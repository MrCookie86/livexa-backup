package com.anonymous.LiveSocialNew.beauty;

import android.os.SystemClock;
import android.util.Log;
import com.tencent.xmagic.XmagicApi;
import com.tencent.xmagic.XmagicConstant.BeautyConstant;
import com.tencent.xmagic.bean.TEFaceData;
import com.tencent.xmagic.bean.TEHandData;
import com.tencent.xmagic.bean.TEBodyData;
import java.util.Arrays;
import java.util.List;
import java.util.concurrent.atomic.AtomicReference;

public final class LivexaBeautyEffects {

    private static final String TAG = "LIVEXABeauty";
    private static final long EFFECT_RETRY_MS = 2500L;
    private static final long STATUS_FRESH_MS = 1500L;

    private static final String[] EFFECTS = {
        BeautyConstant.BEAUTY_SMOOTH,
        BeautyConstant.BEAUTY_WHITEN,
        BeautyConstant.BEAUTY_FACE_THIN,
        BeautyConstant.BEAUTY_FACE_SKIN_RETOUCH_AI,
        BeautyConstant.BEAUTY_ENLARGE_EYE,
        BeautyConstant.BEAUTY_NOSE_THIN,
        BeautyConstant.BEAUTY_FACE_JAW,
        BeautyConstant.BEAUTY_EYE_LIGHTEN,
        BeautyConstant.BEAUTY_FACE_REMOVE_EYE_BAGS,
        BeautyConstant.BEAUTY_TOOTH_WHITEN,
        BeautyConstant.BEAUTY_FACE_REMOVE_WRINKLE,
        BeautyConstant.BEAUTY_FACE_THIN_CHEEKBONE,
        BeautyConstant.BEAUTY_FACE_MAKEUP_EYEBALL
    };

    private static final int IRIS = EFFECTS.length - 1;
    private static final class Settings {
        final boolean enabled;
        final int[] values;

        Settings(boolean enabled, int[] requested, int irisStyle) {
            this.enabled = enabled;
            this.values = new int[EFFECTS.length];
            for (int i = 0; i < values.length && i < requested.length; i++) {
                values[i] = clamp(requested[i]);
            }
            // Store style plus strength as a single cache key. Zero removes the lens.
            if (values[IRIS] > 0) values[IRIS] += 101 * Math.max(0, Math.min(9, irisStyle));
        }
    }

    private static volatile Settings settings = new Settings(false, new int[0], 0);
    private static final AtomicReference<LivexaBeautyEffects> activeInstance = new AtomicReference<>();

    private final int[] applied = new int[EFFECTS.length];
    private final int[] attempted = new int[EFFECTS.length];
    private final long[] retryAt = new long[EFFECTS.length];
    private volatile int acceptedMask;
    private volatile int rejectedMask;
    private volatile long processedAt = -1L;
    private volatile long faceAt = -1L;
    private volatile int listenerGeneration;

    public static synchronized void update(
        boolean active, int smooth, int brightness, int slim, int retouch
    ) {
        updateAdvanced(active, new int[] {smooth, brightness, slim, retouch}, 0);
    }

    public static synchronized void updateAdvanced(boolean active, int[] values, int irisStyle) {
        Settings next = new Settings(active, values, irisStyle);
        settings = next;
        if (!next.enabled) {
            LivexaBeautyEffects instance = activeInstance.get();
            if (instance != null) instance.markInactive();
        }
    }

    private static int clamp(int value) {
        return Math.max(0, Math.min(100, value));
    }

    public static boolean isEnabled() {
        return settings.enabled;
    }

    private static boolean fresh(long time) {
        return time >= 0L && SystemClock.elapsedRealtime() - time <= STATUS_FRESH_MS;
    }

    public static boolean isProcessing() {
        LivexaBeautyEffects instance = activeInstance.get();
        return settings.enabled && instance != null && fresh(instance.processedAt);
    }

    public static boolean hasFace() {
        LivexaBeautyEffects instance = activeInstance.get();
        return settings.enabled && instance != null &&
            fresh(instance.processedAt) && fresh(instance.faceAt);
    }

    public static int getAcceptedMask() {
        LivexaBeautyEffects instance = activeInstance.get();
        return settings.enabled && instance != null ? instance.acceptedMask : 0;
    }

    public static int getRejectedMask() {
        LivexaBeautyEffects instance = activeInstance.get();
        return settings.enabled && instance != null ? instance.rejectedMask : 0;
    }

    public void attach(XmagicApi api) {
        markInactive();
        Arrays.fill(applied, -1);
        Arrays.fill(attempted, -1);
        Arrays.fill(retryAt, 0L);
        acceptedMask = rejectedMask = 0;
        final int generation = ++listenerGeneration;
        // Face-occlusion-aware makeup and skin-only brightness; best effort on this SDK tier.
        try {
            api.setFeatureEnableDisable(com.tencent.xmagic.XmagicConstant.FeatureName.WHITEN_ONLY_SKIN_AREA, true);
            api.setFeatureEnableDisable(com.tencent.xmagic.XmagicConstant.FeatureName.SEGMENTATION_FACE_BLOCK, true);
        } catch (Exception | LinkageError error) {
            Log.w(TAG, "Optional segmentation capability unavailable", error);
        }

        api.setAIDataListener(new XmagicApi.XmagicAIDataListener() {
            @Override
            public void onFaceDataUpdated(List<TEFaceData> faces) {
                if (generation != listenerGeneration || !settings.enabled) return;
                faceAt = faces != null && !faces.isEmpty()
                    ? SystemClock.elapsedRealtime() : -1L;
            }

            @Override
            public void onHandDataUpdated(List<TEHandData> hands) {}

            @Override
            public void onBodyDataUpdated(List<TEBodyData> bodies) {}

            @Override
            public void onAIDataUpdated(String data) {}
        });
    }

    // Runs only on the existing camera processing thread.
    public boolean apply(XmagicApi api) {
        activeInstance.set(this);
        Settings current = settings;
        if (!current.enabled) {
            markInactive();
            return false;
        }

        final long now = SystemClock.elapsedRealtime();
        int accepted = 0;
        int rejected = 0;
        boolean hasActiveEffect = false;
        boolean staleZeroEffect = false;

        for (int i = 0; i < EFFECTS.length; i++) {
            final int value = current.values[i];
            final int bit = 1 << i;

            if (i == IRIS && value == 0 && applied[i] < 0) applied[i] = 0;
            if (applied[i] != value &&
                (attempted[i] != value || now >= retryAt[i])) {
                boolean firstOrRecovered = applied[i] < 0 || attempted[i] != applied[i];
                attempted[i] = value;
                // A changed slider value is attempted immediately; an unchanged
                // rejected value is never retried on every single camera frame.
                retryAt[i] = now + EFFECT_RETRY_MS;
                try {
                    final int strength = i == IRIS ? value % 101 : value;
                    final String path = i == IRIS && value > 0
                        ? "/images/beauty/eyes_makeup_eyeball_" + (value / 101) + ".png"
                        : null;
                    // Remove an existing lens with its last resource and zero intensity.
                    final String resource = i == IRIS && value == 0 && applied[i] > 0
                        ? "/images/beauty/eyes_makeup_eyeball_" + (applied[i] / 101) + ".png"
                        : path;
                    if (api.setEffect(EFFECTS[i], strength, resource, null)) {
                        applied[i] = value;
                        if (firstOrRecovered && value != 0) Log.i(TAG, "Effect accepted: " + EFFECTS[i]);
                    } else {
                        Log.w(TAG, "Effect rejected: " + EFFECTS[i]);
                    }
                } catch (Exception | LinkageError error) {
                    Log.w(TAG, "Effect failed: " + EFFECTS[i], error);
                }
            }

            if (applied[i] == value) {
                accepted |= bit;
                if (value != 0) hasActiveEffect = true;
            } else {
                // A failed reset must not leave a previously applied effect on.
                if (value != 0) {
                    rejected |= bit;
                    if (applied[i] > 0) staleZeroEffect = true;
                }
                else if (applied[i] > 0) {
                    rejected |= bit;
                    staleZeroEffect = true;
                }
            }
        }

        acceptedMask = accepted;
        rejectedMask = rejected;

        return hasActiveEffect && !staleZeroEffect && settings.enabled;
    }

    public void markProcessed() {
        activeInstance.set(this);
        processedAt = SystemClock.elapsedRealtime();
    }

    public void markInactive() {
        processedAt = -1L;
        faceAt = -1L;
    }

    public synchronized void detach() {
        listenerGeneration++;
        markInactive();
        acceptedMask = rejectedMask = 0;
        activeInstance.compareAndSet(this, null);
    }
}
