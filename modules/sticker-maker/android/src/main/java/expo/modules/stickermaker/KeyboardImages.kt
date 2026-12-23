package expo.modules.stickermaker

import android.content.ContentResolver
import android.content.Context
import android.net.Uri
import android.view.View
import android.view.inputmethod.InputMethodManager
import android.widget.EditText
import androidx.core.view.ContentInfoCompat
import androidx.core.view.ViewCompat
import java.io.File
import java.security.MessageDigest
import java.util.UUID

/**
 * MA3-249: pictures sent by the keyboard (stickers, Bitmoji, GIF keys) into a text box.
 * Setting a "receive content" listener makes the box tell the keyboard it takes images, on every
 * Android version (AppCompat before 12, the platform from 12).
 */
internal object KeyboardImages {
  private val TYPES = arrayOf("image/*", "image/png", "image/gif", "image/webp", "image/jpeg")

  /** Keyboard files are small; anything bigger is not a sticker. */
  private const val MAX_INPUT_BYTES = 10 * 1024 * 1024

  /**
   * Calls `onImage` on the main thread for every picture the keyboard commits into `view`. Typed
   * and pasted text is left to the box. Calling it again for the same box changes nothing.
   */
  fun accept(view: View, onImage: (ContentInfoCompat, Uri) -> Unit) {
    val box = view as? EditText ?: throw IllegalStateException("not_a_text_box")
    if (ViewCompat.getOnReceiveContentMimeTypes(box) != null) return

    ViewCompat.setOnReceiveContentListener(box, TYPES) { _, payload ->
      if (payload.source != ContentInfoCompat.SOURCE_INPUT_METHOD) {
        payload
      } else {
        // Only content from the keyboard's provider: never a file path of our own app.
        val parts = payload.partition { item -> item.uri?.scheme == ContentResolver.SCHEME_CONTENT }
        parts.first?.let { images ->
          for (i in 0 until images.clip.itemCount) {
            images.clip.getItemAt(i).uri?.let { onImage(images, it) }
          }
        }
        parts.second
      }
    }
    // A box that already has the keyboard must tell it again what it takes.
    if (box.hasFocus()) {
      val keyboard = box.context.getSystemService(Context.INPUT_METHOD_SERVICE) as InputMethodManager
      keyboard.restartInput(box)
    }
  }

  data class Sticker(val file: File, val bytes: Int, val hash: String)

  /** The picture as a sticker file in `dir`: no cut-out, no outline, animations as one frame. */
  fun toSticker(context: Context, uri: Uri, dir: File): Sticker {
    dir.mkdirs()
    val input = File(dir, "${UUID.randomUUID()}.in")
    try {
      val digest = MessageDigest.getInstance("SHA-256")
      val stream = context.contentResolver.openInputStream(uri)
        ?: throw IllegalStateException("cannot_open_photo")
      stream.use { from ->
        input.outputStream().use { to ->
          val buffer = ByteArray(16 * 1024)
          var total = 0
          while (true) {
            val read = from.read(buffer)
            if (read < 0) break
            total += read
            if (total > MAX_INPUT_BYTES) throw IllegalStateException("image_too_large")
            digest.update(buffer, 0, read)
            to.write(buffer, 0, read)
          }
        }
      }
      val webp = StickerImage.encodeAsSent(StickerImage.decode(context, Uri.fromFile(input)))
      val file = File(dir, "${UUID.randomUUID()}.webp")
      file.writeBytes(webp)
      val hash = digest.digest().joinToString("") { "%02x".format(it) }
      return Sticker(file, webp.size, hash)
    } finally {
      input.delete()
    }
  }
}
