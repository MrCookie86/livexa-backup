package com.anonymous.LiveSocialNew.beauty;

import android.content.Context;
import com.oney.WebRTCModule.videoEffects.ProcessorProvider;
import com.oney.WebRTCModule.videoEffects.ReleasableVideoFrameProcessor;

import livekit.org.webrtc.VideoFrame;
import livekit.org.webrtc.SurfaceTextureHelper;

public final class LivexaBeautyProcessor
    implements ReleasableVideoFrameProcessor {

    private final LivexaBeautyEngine engine;

    public LivexaBeautyProcessor(Context context) {
        engine = new LivexaBeautyEngine(context);
    }

    public static void register(Context context) {
        Context appContext = context.getApplicationContext();

        ProcessorProvider.addProcessor(
            "livexa-tencent-beauty",
            () -> new LivexaBeautyProcessor(appContext)
        );
    }

    @Override
    public VideoFrame process(
        VideoFrame frame,
        SurfaceTextureHelper helper
    ) {
        return engine.process(frame, helper);
    }

    @Override
    public void release() {
        engine.release();
    }
}
