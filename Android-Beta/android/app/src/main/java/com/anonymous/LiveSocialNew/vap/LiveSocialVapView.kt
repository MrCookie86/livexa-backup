package com.anonymous.LiveSocialNew.vap

import android.content.Context
import android.graphics.SurfaceTexture
import android.view.View
import android.view.TextureView
import android.widget.FrameLayout
import android.util.Log
import com.tencent.qgame.animplayer.AnimView
import com.tencent.qgame.animplayer.AnimConfig
import com.tencent.qgame.animplayer.inter.IAnimListener
import java.io.File
import java.util.concurrent.atomic.AtomicBoolean

class LiveSocialVapView(context: Context) : FrameLayout(context) {

    private var layoutQueued = false
    private var released = false
    private val player = object : AnimView(context) {
        override fun onViewAdded(child: View) {
            super.onViewAdded(child)
            if (child is TextureView) {
                trace("TextureView added")
                queueChildLayout()
            }
        }

        override fun requestLayout() {
            super.requestLayout()
            queueChildLayout()
        }

        override fun onSurfaceTextureAvailable(surface: SurfaceTexture, width: Int, height: Int) {
            trace("Surface available ${width}x${height}")
            super.onSurfaceTextureAvailable(surface, width, height)
        }
    }
    private var initialized = false

    var onDiagnostic: ((String) -> Unit)? = null

    private fun trace(message: String) {
        Log.i("LiveSocialVAP", message)
        post { if (!released) onDiagnostic?.invoke(message) }
    }

    private fun queueChildLayout() {
        if (!initialized || released || layoutQueued || !isAttachedToWindow) return
        layoutQueued = true
        postOnAnimation {
            layoutQueued = false
            if (!released && isAttachedToWindow && width > 0 && height > 0) {
                layoutPlayer()
            }
        }
    }

    private fun layoutPlayer() {
        player.forceLayout()
        player.measure(
            View.MeasureSpec.makeMeasureSpec(width, View.MeasureSpec.EXACTLY),
            View.MeasureSpec.makeMeasureSpec(height, View.MeasureSpec.EXACTLY)
        )
        player.layout(0, 0, width, height)
        val texture = player.getChildAt(0) as? TextureView
        if (texture != null && !started.get() && !finished.get()) {
            trace("TextureView layout ${texture.width}x${texture.height}, available=${texture.isAvailable}")
        }
    }
    private val finished = AtomicBoolean(true)
    private val started = AtomicBoolean(false)

    var onPlaybackStarted: (() -> Unit)? = null
    var onPlaybackCompleted: (() -> Unit)? = null
    var onPlaybackError: ((String) -> Unit)? = null

    init {
        addView(
            player,
            LayoutParams(
                LayoutParams.MATCH_PARENT,
                LayoutParams.MATCH_PARENT
            )
        )

        initialized = true
        player.setMute(true)
        player.setAnimListener(object : IAnimListener {

            override fun onVideoConfigReady(
                config: AnimConfig
            ): Boolean {
                trace("VAP config ${config.width}x${config.height}")
                return !finished.get()
            }

            override fun onVideoStart() {
                trace("Decoder started")
            }

            override fun onVideoRender(
                frameIndex: Int,
                config: AnimConfig?
            ) {
                if (!finished.get() &&
                    started.compareAndSet(false, true)) {
                    trace("First frame $frameIndex")
                    post {
                        if (!released) {
                            onPlaybackStarted?.invoke()
                        }
                    }
                }
            }

            override fun onVideoComplete() {
                if (finished.compareAndSet(false, true)) {
                    post {
                        onPlaybackCompleted?.invoke()
                    }
                }
            }

            override fun onVideoDestroy() {
                finished.set(true)
            }

            override fun onFailed(
                errorType: Int,
                errorMsg: String?
            ) {
                reportError("$errorType: $errorMsg")
            }
        })
    }

    private fun reportError(message: String) {
        if (finished.compareAndSet(false, true)) {
            Log.e("LiveSocialVAP", message)
            trace("Failure: $message")
            post {
                onPlaybackError?.invoke(message)
            }
        }
    }

    private var pendingPath: String? = null

    fun playFile(path: String) {
        if (released) return
        trace("File received")
        pendingPath = path
        tryStartPlayback()
    }

    override fun onAttachedToWindow() {
        super.onAttachedToWindow()
        post { tryStartPlayback() }
    }

    override fun onLayout(
        changed: Boolean,
        left: Int,
        top: Int,
        right: Int,
        bottom: Int
    ) {
        super.onLayout(changed, left, top, right, bottom)
        post { tryStartPlayback() }
    }

    private fun tryStartPlayback() {
        val path = pendingPath ?: return

        if (!isAttachedToWindow ||
            width <= 0 || height <= 0) {
            return
        }

        layoutPlayer()
        if (player.width <= 0 || player.height <= 0) {
            pendingPath = null
            finished.set(false)
            reportError("VAP internal layout unavailable")
            return
        }

        pendingPath = null

        trace("Starting ${width}x${height}")

        startFile(path)
    }

    private fun startFile(path: String) {
        if (!finished.compareAndSet(true, false)) {
            return
        }

        started.set(false)

        val file = File(path)

        if (!file.isFile || file.length() == 0L) {
            reportError("VAP file missing or empty")
            return
        }

        try {
            trace("Calling SDK startPlay, bytes=${file.length()}")
            player.startPlay(file)
        } catch (e: Exception) {
            reportError(e.message ?: "Playback failed")
        }
    }

    fun releasePlayback() {
        released = true
        onDiagnostic = null
        stopPlayback()
    }

    fun stopPlayback() {
        pendingPath = null
        finished.set(true)
        player.stopPlay()
    }

    override fun onDetachedFromWindow() {
        stopPlayback()
        super.onDetachedFromWindow()
    }
}
