package `fun`.upup.musicfree.podSound

import android.media.AudioAttributes
import android.media.SoundPool
import com.facebook.react.bridge.ReactApplicationContext
import com.facebook.react.bridge.ReactContextBaseJavaModule
import com.facebook.react.bridge.ReactMethod
import `fun`.upup.musicfree.R

/**
 * AL·POD 滚轮过格音效（唯一的 UI 音效）。
 * SoundPool 只加载一个自合成原创 WAV（res/raw/pod_tick.wav，44ms 木质 tock），
 * 与 TrackPlayer 混音、不打断音乐，走媒体音量；系统媒体音量为 0 时自然静音。
 */
class PodSoundModule(reactContext: ReactApplicationContext) :
    ReactContextBaseJavaModule(reactContext) {

    private val pool: SoundPool = SoundPool.Builder()
        .setMaxStreams(2)
        .setAudioAttributes(
            AudioAttributes.Builder()
                .setUsage(AudioAttributes.USAGE_MEDIA)
                .setContentType(AudioAttributes.CONTENT_TYPE_SONIFICATION)
                .build()
        )
        .build()

    private var tickSampleId: Int = 0
    private var tickLoaded: Boolean = false

    init {
        try {
            pool.setOnLoadCompleteListener { _, sampleId, status ->
                if (status == 0 && sampleId != 0) {
                    tickLoaded = true
                }
            }
            tickSampleId = pool.load(reactContext, R.raw.pod_tick, 1)
        } catch (_: Throwable) {
            tickLoaded = false
        }
    }

    override fun getName(): String = "PodSound"

    @ReactMethod
    fun playTick(volume: Double) {
        if (!tickLoaded || tickSampleId == 0) {
            return
        }
        try {
            val v = volume.coerceIn(0.0, 1.0).toFloat()
            pool.play(tickSampleId, v, v, 1, 0, 1.0f)
        } catch (_: Throwable) {
        }
    }

    override fun invalidate() {
        super.invalidate()
        try {
            pool.release()
        } catch (_: Throwable) {
        }
    }
}