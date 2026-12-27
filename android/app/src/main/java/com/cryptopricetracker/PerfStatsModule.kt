package com.cryptopricetracker

import android.os.Debug
import android.os.Handler
import android.os.HandlerThread
import android.os.Looper
import android.os.Process
import android.os.SystemClock
import android.view.Choreographer
import com.cryptopricetracker.specs.NativePerfStatsSpec
import com.facebook.react.bridge.Arguments
import com.facebook.react.bridge.Promise
import com.facebook.react.bridge.ReactApplicationContext
import java.util.concurrent.atomic.AtomicInteger

/** Readings for the performance bar. Sampling runs on its own thread. */
class PerfStatsModule(context: ReactApplicationContext) : NativePerfStatsSpec(context) {

  private val mainHandler = Handler(Looper.getMainLooper())
  private val samplerThread = HandlerThread("PerfStats").apply { start() }
  private val sampler = Handler(samplerThread.looper)

  private val frames = AtomicInteger(0)

  // Used only on the main thread.
  private var counting = false

  // Used only on the sampler thread.
  private var lastWallMs = 0L
  private var lastCpuMs = 0L

  private val frameCallback =
      object : Choreographer.FrameCallback {
        override fun doFrame(frameTimeNanos: Long) {
          frames.incrementAndGet()
          if (counting) {
            Choreographer.getInstance().postFrameCallback(this)
          }
        }
      }

  override fun start() {
    sampler.post { resetWindow() }
    mainHandler.post {
      if (!counting) {
        counting = true
        Choreographer.getInstance().postFrameCallback(frameCallback)
      }
    }
  }

  override fun stop() {
    mainHandler.post {
      counting = false
      Choreographer.getInstance().removeFrameCallback(frameCallback)
    }
  }

  override fun sample(promise: Promise) {
    val posted =
        sampler.post {
          val elapsedMs = (SystemClock.elapsedRealtime() - lastWallMs).coerceAtLeast(1)
          val cpuMs = Process.getElapsedCpuTime() - lastCpuMs
          val frameCount = frames.get()
          resetWindow()

          promise.resolve(
              Arguments.createMap().apply {
                putDouble("uiFps", frameCount * 1000.0 / elapsedMs)
                putDouble("cpuPercent", cpuMs * 100.0 / elapsedMs)
                // Reads kernel memory maps, which is too slow for the main thread.
                putDouble("ramMb", Debug.getPss() / 1024.0)
              })
        }
    if (!posted) {
      promise.reject("E_PERF_STATS", "The sampler has stopped")
    }
  }

  override fun invalidate() {
    stop()
    samplerThread.quitSafely()
    super.invalidate()
  }

  private fun resetWindow() {
    frames.set(0)
    lastWallMs = SystemClock.elapsedRealtime()
    lastCpuMs = Process.getElapsedCpuTime()
  }
}
