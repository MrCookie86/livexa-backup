package com.anonymous.LiveSocialNew.beauty;

import android.content.Context;
import android.util.Log;
import com.anonymous.LiveSocialNew.BuildConfig;
import com.tencent.xmagic.telicense.TELicenseCheck;

public final class LivexaBeautyLicense {

    private static volatile boolean authorized = false;
    private static volatile boolean checking = false;

    private LivexaBeautyLicense() {}

    public static synchronized void initialize(Context context) {
        if (authorized || checking) return;

        checking = true;

        try {
            TELicenseCheck.getInstance().setTELicense(
                context.getApplicationContext(),
                BuildConfig.TENCENT_BEAUTY_URL,
                BuildConfig.TENCENT_BEAUTY_KEY,
                (code, message) -> {
                    authorized = code == 0;
                    checking = false;

                    Log.i("LIVEXABeauty",
                        "LICENSE_RESULT code=" + code);
                }
            );
        } catch (Exception | LinkageError error) {
            authorized = false;
            checking = false;
            Log.e("LIVEXABeauty", "LICENSE_INIT_FAILED");
        }
    }

    public static boolean isAuthorized() {
        return authorized;
    }
}
