package expo.modules.notificationsound

import android.app.Activity
import android.app.NotificationChannel
import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.media.AudioAttributes
import android.media.RingtoneManager
import android.net.Uri
import android.os.Build
import android.provider.Settings
import expo.modules.kotlin.Promise
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.records.Field
import expo.modules.kotlin.records.Record

private const val PICK_REQUEST = 47123

/** A notification channel with a sound of the phone. `soundUri` null means silent. */
class SoundChannel : Record {
  @Field var id: String = ""
  @Field var name: String = ""
  @Field var importance: String = "default"
  @Field var vibration: List<Double> = emptyList()
  @Field var soundUri: String? = null

  /** An existing channel whose importance and vibration the person may have changed. */
  @Field var copyFrom: String? = null
}

// The phone's own notification sounds (V6-12): the system picker, and channels that play the
// chosen one. expo-notifications can only give a channel a sound bundled in the app.
class NotificationSoundModule : Module() {
  private var pending: Promise? = null

  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()

  override fun definition() = ModuleDefinition {
    Name("NotificationSound")

    // `current`: null is the phone's default sound, "" is silent, else a sound's uri.
    AsyncFunction("pick") { title: String, current: String?, promise: Promise ->
      val activity = appContext.currentActivity ?: throw Exceptions.MissingActivity()
      // A picker whose answer never came (the screen was destroyed) must not block the next one.
      pending?.resolve(null)
      val existing: Uri? = when {
        current == null -> Settings.System.DEFAULT_NOTIFICATION_URI
        current.isEmpty() -> null
        else -> Uri.parse(current)
      }
      val intent = Intent(RingtoneManager.ACTION_RINGTONE_PICKER).apply {
        putExtra(RingtoneManager.EXTRA_RINGTONE_TYPE, RingtoneManager.TYPE_NOTIFICATION)
        putExtra(RingtoneManager.EXTRA_RINGTONE_TITLE, title)
        putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_DEFAULT, true)
        putExtra(RingtoneManager.EXTRA_RINGTONE_SHOW_SILENT, true)
        putExtra(RingtoneManager.EXTRA_RINGTONE_DEFAULT_URI, Settings.System.DEFAULT_NOTIFICATION_URI)
        putExtra(RingtoneManager.EXTRA_RINGTONE_EXISTING_URI, existing)
      }
      pending = promise
      try {
        activity.startActivityForResult(intent, PICK_REQUEST)
      } catch (e: Exception) {
        pending = null
        promise.reject("ERR_NO_SOUND_PICKER", "This phone has no sound picker", e)
      }
    }.runOnQueue(Queues.MAIN)

    OnActivityResult { _, payload ->
      if (payload.requestCode != PICK_REQUEST) return@OnActivityResult
      val promise = pending ?: return@OnActivityResult
      pending = null
      if (payload.resultCode != Activity.RESULT_OK) {
        promise.resolve(null)
        return@OnActivityResult
      }
      @Suppress("DEPRECATION")
      val uri = payload.data?.getParcelableExtra<Uri>(RingtoneManager.EXTRA_RINGTONE_PICKED_URI)
      promise.resolve(
        when (uri) {
          null -> mapOf("kind" to "silent")
          Settings.System.DEFAULT_NOTIFICATION_URI -> mapOf("kind" to "default")
          else -> mapOf("kind" to "sound", "uri" to uri.toString(), "title" to titleOf(uri))
        }
      )
    }

    // Android fixes a channel's sound when it is first created: a new sound is a new id. Creating
    // an id that exists only renames it.
    AsyncFunction("createChannel") { channel: SoundChannel ->
      if (Build.VERSION.SDK_INT < Build.VERSION_CODES.O) return@AsyncFunction
      val manager = context.getSystemService(Context.NOTIFICATION_SERVICE) as NotificationManager
      val source = channel.copyFrom?.let { manager.getNotificationChannel(it) }
      val importance = source?.importance ?: when (channel.importance) {
        "high" -> NotificationManager.IMPORTANCE_HIGH
        "low" -> NotificationManager.IMPORTANCE_LOW
        else -> NotificationManager.IMPORTANCE_DEFAULT
      }
      val created = NotificationChannel(channel.id, channel.name, importance)
      val pattern = source?.vibrationPattern ?: channel.vibration.map { it.toLong() }.toLongArray()
      if (pattern.isNotEmpty()) created.vibrationPattern = pattern
      created.enableVibration(source?.shouldVibrate() ?: true)
      val attributes = AudioAttributes.Builder()
        .setUsage(AudioAttributes.USAGE_NOTIFICATION)
        .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
        .build()
      created.setSound(channel.soundUri?.let { Uri.parse(it) }, attributes)
      manager.createNotificationChannel(created)
    }
  }

  private fun titleOf(uri: Uri): String =
    try {
      RingtoneManager.getRingtone(context, uri)?.getTitle(context) ?: ""
    } catch (e: Exception) {
      ""
    }
}
