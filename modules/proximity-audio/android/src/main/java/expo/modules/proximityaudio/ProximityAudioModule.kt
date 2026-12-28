package expo.modules.proximityaudio

import android.content.Context
import android.hardware.Sensor
import android.hardware.SensorEvent
import android.hardware.SensorEventListener
import android.hardware.SensorManager
import android.media.AudioDeviceCallback
import android.media.AudioDeviceInfo
import android.media.AudioManager
import android.os.Build
import android.os.Handler
import android.os.Looper
import android.os.PowerManager
import androidx.media3.common.AudioAttributes
import androidx.media3.common.C
import androidx.media3.exoplayer.ExoPlayer
import expo.modules.kotlin.exception.Exceptions
import expo.modules.kotlin.functions.Queues
import expo.modules.kotlin.modules.Module
import expo.modules.kotlin.modules.ModuleDefinition
import expo.modules.kotlin.sharedobjects.SharedRef
import kotlin.math.min

/** Closer than this is "at the ear". Most sensors only say 0 or their maximum. */
private const val NEAR_CM = 5f

/** Where the sound belongs to the person already: nothing is moved while one is connected. */
private val HEADPHONES = setOf(
  AudioDeviceInfo.TYPE_WIRED_HEADSET,
  AudioDeviceInfo.TYPE_WIRED_HEADPHONES,
  AudioDeviceInfo.TYPE_USB_HEADSET,
  AudioDeviceInfo.TYPE_USB_DEVICE,
  AudioDeviceInfo.TYPE_BLUETOOTH_A2DP,
  AudioDeviceInfo.TYPE_BLUETOOTH_SCO,
  // Hearing aid, Bluetooth LE headset and speaker: newer constants, by value.
  23,
  26,
  27
)

// MA3-322 (V7-15): while a voice note plays, holding the phone to the ear moves the sound to the
// earpiece and turns the screen off. Everything here runs on the main thread.
class ProximityAudioModule : Module() {
  private val context: Context
    get() = appContext.reactContext ?: throw Exceptions.ReactContextLost()
  private val audio by lazy { context.getSystemService(Context.AUDIO_SERVICE) as AudioManager }
  private val sensors by lazy { context.getSystemService(Context.SENSOR_SERVICE) as SensorManager }
  private val power by lazy { context.getSystemService(Context.POWER_SERVICE) as PowerManager }
  private val main = Handler(Looper.getMainLooper())

  /** The voice that is playing, from start to stop, also while the app is behind. */
  private var player: ExoPlayer? = null
  private var listening = false
  private var near = false
  private var atEar = false
  private var speakerWasOn = false
  private var screenLock: PowerManager.WakeLock? = null

  private val sensorListener = object : SensorEventListener {
    override fun onSensorChanged(event: SensorEvent) {
      val close = event.values[0] < min(event.sensor.maximumRange, NEAR_CM)
      // Lifted from the ear: stop, so it does not carry on aloud on the loudspeaker.
      if (near && !close && atEar) player?.pause()
      near = close
      update()
    }

    override fun onAccuracyChanged(sensor: Sensor, accuracy: Int) {}
  }

  private val deviceListener = object : AudioDeviceCallback() {
    override fun onAudioDevicesAdded(added: Array<out AudioDeviceInfo>) = update()

    override fun onAudioDevicesRemoved(removed: Array<out AudioDeviceInfo>) = update()
  }

  override fun definition() = ModuleDefinition {
    Name("ProximityAudio")

    // `voice` is the expo-audio player that started to sound.
    AsyncFunction("start") { voice: SharedRef<*> ->
      val next = voice.ref as? ExoPlayer ?: return@AsyncFunction
      if (next !== player) toSpeaker()
      player = next
      listen()
      update()
    }.runOnQueue(Queues.MAIN)

    AsyncFunction("stop") {
      // Still at the ear: the screen stays dark until the phone is moved away.
      release(PowerManager.RELEASE_FLAG_WAIT_FOR_NO_PROXIMITY)
      player = null
    }.runOnQueue(Queues.MAIN)

    OnActivityEntersBackground { main.post { release(0) } }

    OnActivityEntersForeground {
      main.post {
        if (player != null) listen()
      }
    }

    OnDestroy {
      main.post {
        release(0)
        player = null
      }
    }
  }

  private fun listen() {
    if (listening) return
    val sensor = sensors.getDefaultSensor(Sensor.TYPE_PROXIMITY) ?: return
    // Tablets without an earpiece have nowhere else to send it.
    if (outputs().none { it.type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }) return
    listening = true
    near = false
    sensors.registerListener(sensorListener, sensor, SensorManager.SENSOR_DELAY_NORMAL)
    audio.registerAudioDeviceCallback(deviceListener, main)
  }

  /** Lets go of the sensor, the screen and the earpiece. */
  private fun release(flags: Int) {
    if (listening) {
      listening = false
      sensors.unregisterListener(sensorListener)
      audio.unregisterAudioDeviceCallback(deviceListener)
    }
    near = false
    toSpeaker()
    unlockScreen(flags)
  }

  private fun update() {
    if (!listening) return
    val headphones = outputs().any { it.type in HEADPHONES }
    if (headphones) unlockScreen(0) else lockScreen()
    if (near && !headphones) toEar() else toSpeaker()
  }

  private fun outputs() = audio.getDevices(AudioManager.GET_DEVICES_OUTPUTS)

  /** While held, the system itself darkens the screen when something is close. */
  private fun lockScreen() {
    if (screenLock != null) return
    if (!power.isWakeLockLevelSupported(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK)) return
    screenLock = power
      .newWakeLock(PowerManager.PROXIMITY_SCREEN_OFF_WAKE_LOCK, "ma3an:voice")
      .apply {
        setReferenceCounted(false)
        // Longer than any voice note; a safety net only.
        acquire(10 * 60 * 1000L)
      }
  }

  private fun unlockScreen(flags: Int) {
    screenLock?.let { if (it.isHeld) it.release(flags) }
    screenLock = null
  }

  @Suppress("DEPRECATION")
  private fun toEar() {
    val voice = player ?: return
    // A phone call has the audio: leave it alone.
    if (atEar || audio.mode != AudioManager.MODE_NORMAL) return
    atEar = true
    speakerWasOn = audio.isSpeakerphoneOn
    audio.mode = AudioManager.MODE_IN_COMMUNICATION
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      audio.availableCommunicationDevices
        .firstOrNull { it.type == AudioDeviceInfo.TYPE_BUILTIN_EARPIECE }
        ?.let { audio.setCommunicationDevice(it) }
    } else {
      audio.isSpeakerphoneOn = false
    }
    // A "media" stream stays on the loudspeaker on many phones; a "call" one follows the ear.
    voice.setAudioAttributes(
      AudioAttributes.Builder()
        .setUsage(C.USAGE_VOICE_COMMUNICATION)
        .setContentType(C.AUDIO_CONTENT_TYPE_SPEECH)
        .build(),
      false
    )
  }

  @Suppress("DEPRECATION")
  private fun toSpeaker() {
    if (!atEar) return
    atEar = false
    player?.setAudioAttributes(AudioAttributes.DEFAULT, false)
    if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.S) {
      audio.clearCommunicationDevice()
    } else {
      audio.isSpeakerphoneOn = speakerWasOn
    }
    audio.mode = AudioManager.MODE_NORMAL
  }
}
