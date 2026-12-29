package com.anonymous.LiveSocialNew.beauty;

import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.Arguments;
import com.facebook.react.bridge.WritableMap;
import com.facebook.react.bridge.ReadableArray;

public final class LivexaBeautyModule
    extends ReactContextBaseJavaModule {

    public LivexaBeautyModule(ReactApplicationContext context) {
        super(context);
    }

    @Override
    public String getName() {
        return "LivexaBeauty";
    }

    @ReactMethod
    public void update(
        boolean enabled,
        int smooth,
        int brightness,
        int slim,
        int retouch,
        Promise promise
    ) {
        LivexaBeautyEffects.update(
            enabled, smooth, brightness, slim, retouch
        );

        promise.resolve(true);
    }

    @ReactMethod
    public void updateAdvanced(boolean enabled, ReadableArray values, int irisStyle, Promise promise) {
        if (values == null || values.size() != 13) {
            promise.reject("BEAUTY_PARAMS", "Expected 13 effect strengths");
            return;
        }
        try {
            int[] strengths = new int[values.size()];
            for (int i = 0; i < strengths.length; i++) strengths[i] = values.getInt(i);
            LivexaBeautyEffects.updateAdvanced(enabled, strengths, irisStyle);
            promise.resolve(true);
        } catch (Exception error) {
            promise.reject("BEAUTY_PARAMS", error);
        }
    }

    @ReactMethod
    public void getStatus(Promise promise) {
        WritableMap status = Arguments.createMap();

        status.putBoolean(
            "authorized",
            LivexaBeautyLicense.isAuthorized()
        );

        status.putBoolean(
            "enabled",
            LivexaBeautyEffects.isEnabled()
        );

        status.putBoolean(
            "faceDetected",
            LivexaBeautyEffects.hasFace()
        );

        status.putBoolean("processing", LivexaBeautyEffects.isProcessing());
        status.putInt("acceptedMask", LivexaBeautyEffects.getAcceptedMask());
        status.putInt("rejectedMask", LivexaBeautyEffects.getRejectedMask());

        promise.resolve(status);
    }
}
