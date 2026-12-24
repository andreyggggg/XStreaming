package com.xstreaming;

import android.content.Context;
import android.content.SharedPreferences;

public final class LowLatencyDecoderConfig {
    public static final String MODE_STANDARD = "standard";
    public static final String MODE_LOW_LATENCY = "low_latency";
    public static final String MODE_ULTRA_LOW_LATENCY = "ultra_low_latency";

    private static final String PREF_NAME = "xstreaming_low_latency_decoder_config";
    private static final String KEY_ENABLED = "native_low_latency_decoder";
    private static final String KEY_DECODER_MODE = "native_decoder_mode";

    private LowLatencyDecoderConfig() {}

    public static boolean isEnabled(Context context) {
        if (context == null) {
            return true;
        }
        SharedPreferences preferences = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        return preferences.getBoolean(KEY_ENABLED, true);
    }

    public static void setEnabled(Context context, boolean enabled) {
        if (context == null) {
            return;
        }
        SharedPreferences preferences = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        preferences.edit().putBoolean(KEY_ENABLED, enabled).apply();
    }

    public static String getDecoderMode(Context context) {
        if (context == null) {
            return MODE_LOW_LATENCY;
        }
        SharedPreferences preferences = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        String mode = preferences.getString(KEY_DECODER_MODE, MODE_LOW_LATENCY);
        if (MODE_STANDARD.equals(mode) || MODE_ULTRA_LOW_LATENCY.equals(mode)) {
            return mode;
        }
        return MODE_LOW_LATENCY;
    }

    public static void setDecoderMode(Context context, String mode) {
        if (context == null) {
            return;
        }
        String normalized = MODE_LOW_LATENCY;
        if (MODE_STANDARD.equals(mode)) {
            normalized = MODE_STANDARD;
        } else if (MODE_ULTRA_LOW_LATENCY.equals(mode)) {
            normalized = MODE_ULTRA_LOW_LATENCY;
        }
        SharedPreferences preferences = context.getSharedPreferences(PREF_NAME, Context.MODE_PRIVATE);
        preferences.edit().putString(KEY_DECODER_MODE, normalized).apply();
    }
}
