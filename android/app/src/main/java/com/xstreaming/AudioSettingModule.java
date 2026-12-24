package com.xstreaming;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;
import android.net.NetworkRequest;

import com.facebook.react.bridge.Promise;
import com.facebook.react.bridge.ReactApplicationContext;
import com.facebook.react.bridge.ReactContextBaseJavaModule;
import com.facebook.react.bridge.ReactMethod;
import com.facebook.react.modules.core.DeviceEventManagerModule;

public class AudioSettingModule extends ReactContextBaseJavaModule {
    public static final String EVENT_NETWORK_TRANSPORT_CHANGED = "XStreamingNetworkTransportChanged";

    private final ReactApplicationContext reactContext;
    private final Object transportLock = new Object();
    private ConnectivityManager connectivityManager;
    private ConnectivityManager.NetworkCallback networkCallback;
    private String lastEmittedTransport;

    public AudioSettingModule(ReactApplicationContext reactContext) {
        super(reactContext);
        this.reactContext = reactContext;
        registerNetworkCallback();
    }

    @Override
    public String getName() {
        return "AudioSettingModule";
    }

    @ReactMethod
    public void setStereoEnabled(boolean enabled) {
        AudioConfig.setStereoEnabled(reactContext, enabled);
    }

    @ReactMethod
    public void setLowLatencyDecoderEnabled(boolean enabled) {
        LowLatencyDecoderConfig.setEnabled(reactContext, enabled);
    }

    @ReactMethod
    public void setDecoderMode(String mode) {
        LowLatencyDecoderConfig.setDecoderMode(reactContext, mode);
    }

    @ReactMethod
    public void setStreamingPerformanceMode(boolean active) {
        MainActivity activity = MainActivity.instance;
        if (activity != null) {
            activity.setStreamingPerformanceMode(active);
        }
    }

    @ReactMethod(isBlockingSynchronousMethod = true)
    public String getNetworkTransportSync() {
        return NetworkTransportResolver.detectCurrentTransport(getReactApplicationContext());
    }

    @ReactMethod
    public void getNetworkTransport(Promise promise) {
        promise.resolve(getNetworkTransportSync());
    }

    @Override
    public void invalidate() {
        unregisterNetworkCallback();
        super.invalidate();
    }

    private void registerNetworkCallback() {
        try {
            Context appContext = reactContext.getApplicationContext();
            if (appContext == null) {
                appContext = reactContext;
            }
            ConnectivityManager cm = (ConnectivityManager) appContext.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                return;
            }
            NetworkRequest request = new NetworkRequest.Builder()
                    .addCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET)
                    .build();
            ConnectivityManager.NetworkCallback callback = new ConnectivityManager.NetworkCallback() {
                @Override
                public void onAvailable(Network network) {
                    emitTransportIfChanged();
                }

                @Override
                public void onLost(Network network) {
                    emitTransportIfChanged();
                }

                @Override
                public void onCapabilitiesChanged(Network network, NetworkCapabilities networkCapabilities) {
                    emitTransportIfChanged();
                }
            };
            cm.registerNetworkCallback(request, callback);
            this.connectivityManager = cm;
            this.networkCallback = callback;
        } catch (Throwable ignored) {
            this.connectivityManager = null;
            this.networkCallback = null;
        }
    }

    private void unregisterNetworkCallback() {
        try {
            if (connectivityManager != null && networkCallback != null) {
                connectivityManager.unregisterNetworkCallback(networkCallback);
            }
        } catch (Throwable ignored) {
        } finally {
            networkCallback = null;
            connectivityManager = null;
        }
    }

    private void emitTransportIfChanged() {
        try {
            String next = NetworkTransportResolver.detectCurrentTransport(reactContext);
            synchronized (transportLock) {
                if (next.equals(lastEmittedTransport)) {
                    return;
                }
                lastEmittedTransport = next;
            }
            if (reactContext.hasActiveReactInstance()) {
                reactContext
                        .getJSModule(DeviceEventManagerModule.RCTDeviceEventEmitter.class)
                        .emit(EVENT_NETWORK_TRANSPORT_CHANGED, next);
            }
        } catch (Throwable ignored) {
        }
    }
}
