package expo.modules.stickermaker

import android.content.Context
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.net.Uri
import android.os.Handler
import android.os.Looper
import android.view.View
import androidx.core.view.ContentInfoCompat
import com.google.android.gms.common.ConnectionResult
import com.google.android.gms.common.GoogleApiAvailability
import com.google.android.gms.common.moduleinstall.InstallStatusListener
import com.google.android.gms.common.moduleinstall.ModuleInstall
import com.google.android.gms.common.moduleinstall.ModuleInstallClient
import com.google.android.gms.common.moduleinstall.ModuleInstallRequest
import com.google.android.gms.common.moduleinstall.ModuleInstallStatusUpdate
import com.google.android.gms.common.moduleinstall.ModuleInstallStatusUpdate.InstallState
import com.google.android.gms.tasks.Tasks
import com.google.mlkit.vision.common.InputImage
import com.google.mlkit.vision.segmentation.subject.SubjectSegmentation
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenter
import com.google.mlkit.vision.segmentation.subject.SubjectSegmenterOptions
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import java.io.File
import java.util.UUID
import java.util.concurrent.Executors
import java.util.concurrent.atomic.AtomicBoolean

private const val PROGRESS_EVENT = "onModelProgress"
private const val KEYBOARD_EVENT = "onKeyboardImage"
private const val DOWNLOAD_TIMEOUT_MS = 120_000L

/**
 * MA3-249: turns a photo, or a picture sent by the keyboard, into a sticker on the phone. A photo
 * never leaves it: only the finished WebP is uploaded by the app. Error codes are read by src/features/room/stickers/maker.ts.
 */
class StickerMakerModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  // Image work takes seconds; it must not hold the thread the other modules share.
  private val worker = Executors.newSingleThreadExecutor()

  private val segmenter: SubjectSegmenter by lazy {
    SubjectSegmentation.getClient(
      SubjectSegmenterOptions.Builder().enableForegroundBitmap().build()
    )
  }

  override fun definition() = ModuleDefinition {
    Name("StickerMaker")

    Events(PROGRESS_EVENT, KEYBOARD_EVENT)

    AsyncFunction("ensureModel") { promise: Promise -> ensureModel(promise) }

    AsyncFunction("make") { uri: String, wholePhoto: Boolean, promise: Promise ->
      worker.execute {
        try {
          promise.resolve(make(Uri.parse(uri), wholePhoto))
        } catch (e: Throwable) {
          // Also OutOfMemoryError: a huge photo must fail with a message, not end the app.
          promise.reject("ERR_STICKER", e.message ?: "sticker_failed", e)
        }
      }
    }

    // The argument is the text box's view tag.
    AsyncFunction("acceptKeyboardImages") { view: View ->
      val tag = view.id
      KeyboardImages.accept(view) { content, uri -> receive(tag, content, uri) }
    }.runOnQueue(Queues.MAIN)

    Function("discard") { uri: String ->
      val path = Uri.parse(uri).path
      if (path != null) {
        val file = File(path)
        // Only files this module wrote.
        if (file.parentFile == outputDir()) file.delete()
      }
    }

    OnDestroy { worker.shutdown() }
  }

  /** `content` is held until the picture is read: it carries the permission to read `uri`. */
  private fun receive(tag: Int, content: ContentInfoCompat, uri: Uri) {
    worker.execute {
      val event = try {
        val sticker = KeyboardImages.toSticker(context, uri, outputDir())
        mapOf(
          "target" to tag,
          "uri" to Uri.fromFile(sticker.file).toString(),
          "bytes" to sticker.bytes,
          "hash" to sticker.hash
        )
      } catch (e: Throwable) {
        mapOf("target" to tag, "error" to (e.message ?: "sticker_failed"))
      }
      // Still referenced here, so the permission outlived the read above.
      content.clip
      sendEvent(KEYBOARD_EVENT, event)
    }
  }

  private fun outputDir() = File(context.cacheDir, "sticker-maker")

  private fun make(uri: Uri, wholePhoto: Boolean): Map<String, Any> {
    val photo = StickerImage.decode(context, uri)
    val subject = if (wholePhoto) {
      StickerImage.roundedSquare(photo)
    } else {
      val result = Tasks.await(segmenter.process(InputImage.fromBitmap(photo, 0)))
      result.foregroundBitmap?.let { StickerImage.cropToSubject(it) }
        ?: return mapOf("found" to false)
    }
    val bytes = StickerImage.encode(StickerImage.compose(subject))
    val dir = outputDir().apply { mkdirs() }
    val file = File(dir, "${UUID.randomUUID()}.webp")
    file.writeBytes(bytes)
    return mapOf("found" to true, "uri" to Uri.fromFile(file).toString(), "bytes" to bytes.size)
  }

  private fun ensureModel(promise: Promise) {
    val play = GoogleApiAvailability.getInstance().isGooglePlayServicesAvailable(context)
    if (play != ConnectionResult.SUCCESS) {
      promise.reject("ERR_NO_PLAY_SERVICES", "Google Play services is not available", null)
      return
    }
    val client = ModuleInstall.getClient(context)
    client.areModulesAvailable(segmenter)
      .addOnSuccessListener { response ->
        if (response.areModulesAvailable()) promise.resolve(null)
        else if (!isOnline()) promise.reject("ERR_OFFLINE", "No network for the download", null)
        else download(client, promise)
      }
      .addOnFailureListener { e -> promise.reject("ERR_DOWNLOAD", e.message ?: "", e) }
  }

  /** Asks Play services for the model and reports progress (0 to 1) until it is installed. */
  private fun download(client: ModuleInstallClient, promise: Promise) {
    val done = AtomicBoolean(false)
    val main = Handler(Looper.getMainLooper())
    var listener: InstallStatusListener? = null

    fun finish(code: String?, message: String = "") {
      if (!done.compareAndSet(false, true)) return
      main.removeCallbacksAndMessages(done)
      listener?.let { client.unregisterListener(it) }
      if (code == null) promise.resolve(null) else promise.reject(code, message, null)
    }

    listener = InstallStatusListener { update: ModuleInstallStatusUpdate ->
      update.progressInfo?.let { info ->
        if (info.totalBytesToDownload > 0) {
          val progress = info.bytesDownloaded.toDouble() / info.totalBytesToDownload
          sendEvent(PROGRESS_EVENT, mapOf("progress" to progress))
        }
      }
      when (update.installState) {
        InstallState.STATE_COMPLETED -> finish(null)
        InstallState.STATE_FAILED, InstallState.STATE_CANCELED ->
          finish("ERR_DOWNLOAD", "error ${update.errorCode}")
      }
    }

    // A paused download would otherwise leave the screen waiting for ever.
    main.postAtTime(
      { finish("ERR_DOWNLOAD", "timeout") },
      done,
      android.os.SystemClock.uptimeMillis() + DOWNLOAD_TIMEOUT_MS
    )

    val request = ModuleInstallRequest.newBuilder()
      .addApi(segmenter)
      .setListener(listener!!)
      .build()
    client.installModules(request)
      .addOnSuccessListener { if (it.areModulesAlreadyInstalled()) finish(null) }
      .addOnFailureListener { e -> finish("ERR_DOWNLOAD", e.message ?: "") }
  }

  private fun isOnline(): Boolean {
    val manager = context.getSystemService(Context.CONNECTIVITY_SERVICE) as ConnectivityManager
    val capabilities = manager.getNetworkCapabilities(manager.activeNetwork) ?: return false
    return capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
  }
}
