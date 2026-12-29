package com.anonymous.LiveSocialNew.beauty;

import android.content.Context;
import android.graphics.Matrix;
import android.os.SystemClock;
import android.util.Log;

import com.tencent.xmagic.XmagicApi;
import com.tencent.xmagic.bean.TEImageOrientation;

import livekit.org.webrtc.VideoFrame;
import livekit.org.webrtc.TextureBufferImpl;
import livekit.org.webrtc.SurfaceTextureHelper;
import livekit.org.webrtc.YuvConverter;

public final class LivexaBeautyEngine {

    private static final String TAG = "LIVEXABeauty";
    private static final long MAX_RETRY_DELAY_MS = 30000L;

    private final Context context;
    private final LivexaBeautyGpu gpu = new LivexaBeautyGpu();
    private final LivexaBeautyEffects effects = new LivexaBeautyEffects();

    private static boolean resourcesPrepared = false;

    private XmagicApi api;
    private YuvConverter converter;

    private int consecutiveFailures = 0;
    private long retryAtMs = 0L;

    public LivexaBeautyEngine(Context context) {
        this.context = context.getApplicationContext();
    }

    public VideoFrame process(VideoFrame frame, SurfaceTextureHelper helper) {
        if (!LivexaBeautyLicense.isAuthorized()
            || !LivexaBeautyEffects.isEnabled()
            || !(frame.getBuffer() instanceof VideoFrame.TextureBuffer)) {
            effects.markInactive();
            return original(frame);
        }

        if (SystemClock.elapsedRealtime() < retryAtMs) {
            effects.markInactive();
            return original(frame);
        }

        try {
            if (api == null) {
                String resDir = context.getFilesDir().getAbsolutePath();

                synchronized (LivexaBeautyEngine.class) {
                    if (!resourcesPrepared) {
                        int result = XmagicApi.addAiModeFilesFromAssets(
                            context, resDir
                        );

                        if (result != 0) {
                            throw new IllegalStateException(
                                "Tencent resource preparation failed: " + result
                            );
                        }

                        resourcesPrepared = true;
                        Log.i(TAG, "Tencent AI resources prepared");
                    }
                }

                api = new XmagicApi(context, resDir);

                if (!api.isInitialized()) {
                    throw new IllegalStateException("Tencent initialization failed: " + api.getInitErrorCode());
                }

                effects.attach(api);
                converter = new YuvConverter();
            }

            if (!effects.apply(api)) {
                effects.markInactive();
                return original(frame);
            }

            switch (frame.getRotation()) {
                case 90:
                    api.setImageOrientation(TEImageOrientation.ROTATION_90);
                    break;
                case 180:
                    api.setImageOrientation(TEImageOrientation.ROTATION_180);
                    break;
                case 270:
                    api.setImageOrientation(TEImageOrientation.ROTATION_270);
                    break;
                default:
                    api.setImageOrientation(TEImageOrientation.ROTATION_0);
            }

            VideoFrame.TextureBuffer source =
                (VideoFrame.TextureBuffer) frame.getBuffer();

            int width = source.getWidth();
            int height = source.getHeight();

            int input = gpu.prepare(source);
            int output = api.process(input, width, height);

            int processError = api.getLatestProcessError();
            if (output <= 0 || processError != 0) {
                throw new IllegalStateException("Tencent frame processing failed: " + processError);
            }

            TextureBufferImpl temporary = new TextureBufferImpl(
                width,
                height,
                VideoFrame.TextureBuffer.Type.RGB,
                output,
                new Matrix(),
                helper.getHandler(),
                converter,
                () -> {}
            );

            try {
                VideoFrame.I420Buffer converted = temporary.toI420();

                if (converted == null) {
                    throw new IllegalStateException("Beauty frame conversion failed");
                }

                consecutiveFailures = 0;
                retryAtMs = 0L;

                // Beauty OFF/Before must remain authoritative even if the
                // switch changed while this frame was being rendered.
                if (!LivexaBeautyEffects.isEnabled()) {
                    converted.release();
                    effects.markInactive();
                    return original(frame);
                }

                VideoFrame processed = new VideoFrame(
                    converted,
                    frame.getRotation(),
                    frame.getTimestampNs()
                );
                effects.markProcessed();
                return processed;
            } finally {
                temporary.release();
            }

        } catch (Exception | LinkageError error) {
            scheduleRecovery(error);
            return original(frame);
        }
    }

    private void scheduleRecovery(Throwable error) {
        consecutiveFailures = Math.min(consecutiveFailures + 1, 6);

        long delay = Math.min(
            1000L << (consecutiveFailures - 1),
            MAX_RETRY_DELAY_MS
        );

        retryAtMs = SystemClock.elapsedRealtime() + delay;

        Log.e(TAG,
            "Beauty recovery scheduled; retry in " + delay + " ms",
            error
        );

        cleanupEngine();
    }

    private void cleanupEngine() {
        effects.detach();

        if (api != null) {
            try {
                api.onDestroy();
            } catch (Exception | LinkageError error) {
                Log.w(TAG, "Tencent cleanup warning", error);
            } finally {
                api = null;
            }
        }

        if (converter != null) {
            try {
                converter.release();
            } catch (Exception | LinkageError error) {
                Log.w(TAG, "Converter cleanup warning", error);
            } finally {
                converter = null;
            }
        }

        try {
            gpu.release();
        } catch (Exception | LinkageError error) {
            Log.w(TAG, "GPU cleanup warning", error);
        }
    }

    private VideoFrame original(VideoFrame frame) {
        frame.retain();
        return frame;
    }

    public void release() {
        cleanupEngine();
        retryAtMs = 0L;
        consecutiveFailures = 0;
    }
}
