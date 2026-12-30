# Add project specific ProGuard rules here.
# By default, the flags in this file are appended to flags specified
# in /usr/local/Cellar/android-sdk/24.3.3/tools/proguard/proguard-android.txt
# You can edit the include path and order by changing the proguardFiles
# directive in build.gradle.
#
# For more details, see
#   http://developer.android.com/guide/developing/tools/proguard.html

# react-native-reanimated
-keep class com.swmansion.reanimated.** { *; }
-keep class com.facebook.react.turbomodule.** { *; }

# Add any project specific keep options here:

# LIVEXA_BA24_TENCENT_KEEP
-keep class com.tencent.xmagic.** { *; }
-keep class org.light.** { *; }
-keep class org.libpag.** { *; }
-keep class org.extra.** { *; }
-keep class com.gyailib.** { *; }
-keep class com.tencent.cloud.iai.lib.** { *; }
-keep class com.tencent.beacon.** { *; }
-keep class com.tencent.qimei.** { *; }
-keep class androidx.exifinterface.** { *; }

# LIVEXA_CRASH05_WEBRTC_JNI_KEEP
-keep class livekit.org.webrtc.** { *; }
-keep class org.webrtc.** { *; }
-keep class com.oney.WebRTCModule.** { *; }


# LIVEXA_CRASH18_PREFIXED_JNI_ZERO
-keep class livekit.org.jni_zero.** { *; }
-keep class org.jni_zero.** { *; }
