package com.anonymous.LiveSocialNew.vap

import com.facebook.react.bridge.Arguments
import com.facebook.react.uimanager.SimpleViewManager
import com.facebook.react.uimanager.ThemedReactContext
import com.facebook.react.uimanager.annotations.ReactProp
import com.facebook.react.uimanager.UIManagerHelper
import com.facebook.react.uimanager.events.Event
import com.facebook.react.bridge.WritableMap

private class VapPlaybackEvent(
    surfaceId: Int,
    viewTag: Int,
    private val name: String,
    private val payload: WritableMap
) : Event<VapPlaybackEvent>(surfaceId, viewTag) {
    override fun getEventName(): String = name
    override fun getEventData(): WritableMap = payload
    override fun canCoalesce(): Boolean = false
}

class LiveSocialVapViewManager :
    SimpleViewManager<LiveSocialVapView>() {

    override fun getName() = "LiveSocialVapPlayer"

    override fun createViewInstance(
        context: ThemedReactContext
    ): LiveSocialVapView {

        val view = LiveSocialVapView(context)

        fun emit(event: String, message: String? = null) {
            val data = Arguments.createMap()

            if (message != null) {
                data.putString("message", message)
            }

            val dispatcher = UIManagerHelper.getEventDispatcherForReactTag(context, view.id)
            if (dispatcher == null) {
                android.util.Log.e("LiveSocialVAP", "No event dispatcher: $event, tag=${view.id}")
                return
            }
            dispatcher.dispatchEvent(
                VapPlaybackEvent(
                    UIManagerHelper.getSurfaceId(view),
                    view.id,
                    event,
                    data
                )
            )
        }

        view.onDiagnostic = { message -> emit("topVapDiagnostic", message) }

        view.onPlaybackStarted = {
            emit("topVapStarted")
        }

        view.onPlaybackCompleted = {
            emit("topVapCompleted")
        }

        view.onPlaybackError = { message ->
            emit("topVapError", message)
        }

        return view
    }

    @ReactProp(name = "filePath")
    fun setFilePath(
        view: LiveSocialVapView,
        path: String?
    ) {
        if (!path.isNullOrBlank()) {
            view.post {
                view.playFile(path)
            }
        }
    }

    override fun getExportedCustomDirectEventTypeConstants():
        MutableMap<String, Any> = mutableMapOf(
            "topVapDiagnostic" to mapOf("registrationName" to "onVapDiagnostic"),
            "topVapStarted" to mapOf(
                "registrationName" to "onVapStarted"
            ),
            "topVapCompleted" to mapOf(
                "registrationName" to "onVapCompleted"
            ),
            "topVapError" to mapOf(
                "registrationName" to "onVapError"
            )
        )

    override fun onDropViewInstance(view: LiveSocialVapView) {
        view.onPlaybackStarted = null
        view.onPlaybackCompleted = null
        view.onPlaybackError = null
        view.releasePlayback()
        super.onDropViewInstance(view)
    }
}
