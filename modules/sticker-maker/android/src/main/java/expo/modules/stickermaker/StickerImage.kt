package expo.modules.stickermaker

import android.content.Context
import android.graphics.Bitmap
import android.graphics.BitmapFactory
import android.graphics.Canvas
import android.graphics.Color
import android.graphics.Matrix
import android.graphics.Paint
import android.graphics.PorterDuff
import android.graphics.PorterDuffXfermode
import android.graphics.RectF
import android.media.ExifInterface
import android.net.Uri
import android.os.Build
import java.io.ByteArrayOutputStream
import kotlin.math.cos
import kotlin.math.max
import kotlin.math.min
import kotlin.math.roundToInt
import kotlin.math.sin

/** The picture work of a sticker (docs/STICKERS.md): size, cut, white outline, WebP. */
internal object StickerImage {
  private const val INPUT_MAX = 1024
  private const val SIZE = 512
  private const val MARGIN = 16
  private const val OUTLINE = 8
  private const val MAX_BYTES = 100 * 1024

  /** The photo, upright, with its longest side at most INPUT_MAX. */
  fun decode(context: Context, uri: Uri): Bitmap {
    fun open() = context.contentResolver.openInputStream(uri)
      ?: throw IllegalStateException("cannot_open_photo")

    val bounds = BitmapFactory.Options().apply { inJustDecodeBounds = true }
    open().use { BitmapFactory.decodeStream(it, null, bounds) }
    var sample = 1
    while (max(bounds.outWidth, bounds.outHeight) / (sample * 2) >= INPUT_MAX) sample *= 2

    val options = BitmapFactory.Options().apply {
      inSampleSize = sample
      inPreferredConfig = Bitmap.Config.ARGB_8888
    }
    val decoded = open().use { BitmapFactory.decodeStream(it, null, options) }
      ?: throw IllegalStateException("cannot_read_photo")

    // A GIF or a plain PNG has no EXIF: that is "upright", not a failure.
    val orientation = runCatching {
      open().use {
        ExifInterface(it).getAttributeInt(
          ExifInterface.TAG_ORIENTATION,
          ExifInterface.ORIENTATION_NORMAL
        )
      }
    }.getOrDefault(ExifInterface.ORIENTATION_NORMAL)
    val matrix = Matrix()
    val scale = min(1f, INPUT_MAX.toFloat() / max(decoded.width, decoded.height))
    matrix.postScale(scale, scale)
    when (orientation) {
      ExifInterface.ORIENTATION_FLIP_HORIZONTAL -> matrix.postScale(-1f, 1f)
      ExifInterface.ORIENTATION_ROTATE_180 -> matrix.postRotate(180f)
      ExifInterface.ORIENTATION_FLIP_VERTICAL -> matrix.postScale(1f, -1f)
      ExifInterface.ORIENTATION_TRANSPOSE -> { matrix.postRotate(90f); matrix.postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_ROTATE_90 -> matrix.postRotate(90f)
      ExifInterface.ORIENTATION_TRANSVERSE -> { matrix.postRotate(270f); matrix.postScale(-1f, 1f) }
      ExifInterface.ORIENTATION_ROTATE_270 -> matrix.postRotate(270f)
    }
    return Bitmap.createBitmap(decoded, 0, 0, decoded.width, decoded.height, matrix, true)
  }

  /** The cut-out without its empty border, or null when (almost) nothing was found. */
  fun cropToSubject(cutOut: Bitmap): Bitmap? {
    val width = cutOut.width
    val height = cutOut.height
    val row = IntArray(width)
    var left = width
    var right = -1
    var top = height
    var bottom = -1
    var opaque = 0
    for (y in 0 until height) {
      cutOut.getPixels(row, 0, width, 0, y, width, 1)
      for (x in 0 until width) {
        if (Color.alpha(row[x]) > 127) {
          opaque++
          if (x < left) left = x
          if (x > right) right = x
          if (y < top) top = y
          if (y > bottom) bottom = y
        }
      }
    }
    // Under half a percent of the photo is noise, not a subject.
    if (opaque < width * height / 200) return null
    return Bitmap.createBitmap(cutOut, left, top, right - left + 1, bottom - top + 1)
  }

  /** "Use the whole photo": its middle square with rounded corners. */
  fun roundedSquare(photo: Bitmap): Bitmap {
    val side = min(photo.width, photo.height)
    val result = Bitmap.createBitmap(side, side, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(result)
    val paint = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG)
    val radius = side * 0.12f
    canvas.drawRoundRect(RectF(0f, 0f, side.toFloat(), side.toFloat()), radius, radius, paint)
    paint.xfermode = PorterDuffXfermode(PorterDuff.Mode.SRC_IN)
    canvas.drawBitmap(photo, (side - photo.width) / 2f, (side - photo.height) / 2f, paint)
    return result
  }

  /** The subject centred on a transparent SIZE x SIZE canvas with a white outline around it. */
  fun compose(subject: Bitmap): Bitmap {
    val room = SIZE - 2 * (MARGIN + OUTLINE)
    val scale = room.toFloat() / max(subject.width, subject.height)
    val width = max(1, (subject.width * scale).roundToInt())
    val height = max(1, (subject.height * scale).roundToInt())
    val scaled = Bitmap.createScaledBitmap(subject, width, height, true)
    val left = (SIZE - width) / 2f
    val top = (SIZE - height) / 2f

    val result = Bitmap.createBitmap(SIZE, SIZE, Bitmap.Config.ARGB_8888)
    val canvas = Canvas(result)
    // The outline is the subject's shape in white, stamped around a circle (a cheap dilation).
    val shape = scaled.extractAlpha()
    val white = Paint(Paint.ANTI_ALIAS_FLAG or Paint.FILTER_BITMAP_FLAG).apply { color = Color.WHITE }
    for (radius in intArrayOf(OUTLINE, OUTLINE / 2)) {
      for (step in 0 until 32) {
        val angle = 2 * Math.PI * step / 32
        canvas.drawBitmap(
          shape,
          left + (cos(angle) * radius).toFloat(),
          top + (sin(angle) * radius).toFloat(),
          white
        )
      }
    }
    canvas.drawBitmap(scaled, left, top, Paint(Paint.FILTER_BITMAP_FLAG))
    return result
  }

  /**
   * A picture kept as it is: longest side at most SIZE (never enlarged), WebP with transparency,
   * at most 100 KB. A very busy one gets smaller until it fits.
   */
  fun encodeAsSent(picture: Bitmap): ByteArray {
    var side = min(SIZE, max(picture.width, picture.height))
    while (true) {
      val scale = side.toFloat() / max(picture.width, picture.height)
      val scaled = Bitmap.createScaledBitmap(
        picture,
        max(1, (picture.width * scale).roundToInt()),
        max(1, (picture.height * scale).roundToInt()),
        true
      )
      try {
        return encode(scaled)
      } catch (e: IllegalStateException) {
        if (side <= SIZE / 4) throw e
        side = side * 3 / 4
      }
    }
  }

  /** Lossy WebP with transparency, at the best quality that fits in 100 KB. */
  fun encode(sticker: Bitmap): ByteArray {
    @Suppress("DEPRECATION")
    val format = if (Build.VERSION.SDK_INT >= Build.VERSION_CODES.R) {
      Bitmap.CompressFormat.WEBP_LOSSY
    } else {
      Bitmap.CompressFormat.WEBP
    }
    for (quality in 90 downTo 10 step 10) {
      val out = ByteArrayOutputStream()
      sticker.compress(format, quality, out)
      if (out.size() <= MAX_BYTES) return out.toByteArray()
    }
    throw IllegalStateException("sticker_too_large")
  }
}
