package com.xstreaming;

import android.content.Context;
import android.net.ConnectivityManager;
import android.net.Network;
import android.net.NetworkCapabilities;

import java.util.ArrayList;
import java.util.List;

/**
 * Resolves the active physical network transport with strict Wi-Fi/Ethernet priority
 * over cellular even when a VPN is active on top of dual-path connectivity.
 */
public final class NetworkTransportResolver {
    public static final String TRANSPORT_WIFI = "wifi";
    public static final String TRANSPORT_CELLULAR = "cellular";
    public static final String TRANSPORT_OTHER = "other";
    public static final String TRANSPORT_NONE = "none";

    private NetworkTransportResolver() {
    }

    public static final class NetworkSnapshot {
        public final boolean hasInternet;
        public final boolean isValidated;
        public final boolean isWifiOrEthernet;
        public final boolean isCellular;
        public final boolean isVpn;
        public final boolean isActive;

        public NetworkSnapshot(
                boolean hasInternet,
                boolean isValidated,
                boolean isWifiOrEthernet,
                boolean isCellular,
                boolean isVpn,
                boolean isActive
        ) {
            this.hasInternet = hasInternet;
            this.isValidated = isValidated;
            this.isWifiOrEthernet = isWifiOrEthernet;
            this.isCellular = isCellular;
            this.isVpn = isVpn;
            this.isActive = isActive;
        }
    }

    public static String resolveTransport(
            NetworkSnapshot activeNetwork,
            List<NetworkSnapshot> allNetworks
    ) {
        if (activeNetwork != null) {
            if (activeNetwork.isWifiOrEthernet) {
                return TRANSPORT_WIFI;
            }
            if (activeNetwork.isVpn) {
                String nonVpnWifi = findNonVpnWifiTransport(allNetworks);
                if (nonVpnWifi != null) {
                    return nonVpnWifi;
                }
                if (activeNetwork.isCellular || hasNonVpnCellularInternet(allNetworks)) {
                    return TRANSPORT_CELLULAR;
                }
                return TRANSPORT_OTHER;
            }
            if (activeNetwork.isCellular) {
                return TRANSPORT_CELLULAR;
            }
            if (activeNetwork.hasInternet) {
                return TRANSPORT_OTHER;
            }
        }

        String nonVpnWifi = findNonVpnWifiTransport(allNetworks);
        if (nonVpnWifi != null) {
            return nonVpnWifi;
        }
        if (hasNonVpnCellularInternet(allNetworks)) {
            return TRANSPORT_CELLULAR;
        }
        if (hasNonVpnOtherInternet(allNetworks)) {
            return TRANSPORT_OTHER;
        }
        return TRANSPORT_NONE;
    }

    private static String findNonVpnWifiTransport(List<NetworkSnapshot> allNetworks) {
        if (allNetworks == null) {
            return null;
        }
        boolean hasUnvalidatedWifi = false;
        for (NetworkSnapshot snapshot : allNetworks) {
            if (snapshot == null || snapshot.isVpn || !snapshot.hasInternet || !snapshot.isWifiOrEthernet) {
                continue;
            }
            if (snapshot.isValidated) {
                return TRANSPORT_WIFI;
            }
            hasUnvalidatedWifi = true;
        }
        return hasUnvalidatedWifi ? TRANSPORT_WIFI : null;
    }

    private static boolean hasNonVpnCellularInternet(List<NetworkSnapshot> allNetworks) {
        if (allNetworks == null) {
            return false;
        }
        for (NetworkSnapshot snapshot : allNetworks) {
            if (snapshot != null && !snapshot.isVpn && snapshot.hasInternet && snapshot.isCellular) {
                return true;
            }
        }
        return false;
    }

    private static boolean hasNonVpnOtherInternet(List<NetworkSnapshot> allNetworks) {
        if (allNetworks == null) {
            return false;
        }
        for (NetworkSnapshot snapshot : allNetworks) {
            if (snapshot != null && !snapshot.isVpn && snapshot.hasInternet) {
                return true;
            }
        }
        return false;
    }

    public static String detectCurrentTransport(Context context) {
        try {
            if (context == null) {
                return TRANSPORT_OTHER;
            }
            Context appContext = context.getApplicationContext();
            if (appContext == null) {
                appContext = context;
            }
            ConnectivityManager cm = (ConnectivityManager) appContext.getSystemService(Context.CONNECTIVITY_SERVICE);
            if (cm == null) {
                return TRANSPORT_OTHER;
            }

            Network activeNetwork = cm.getActiveNetwork();
            NetworkSnapshot activeSnapshot = null;
            if (activeNetwork != null) {
                try {
                    activeSnapshot = toSnapshot(cm.getNetworkCapabilities(activeNetwork), true);
                } catch (Throwable ignored) {
                    activeSnapshot = null;
                }
            }

            List<NetworkSnapshot> allSnapshots = new ArrayList<>();
            Network[] allNetworks = cm.getAllNetworks();
            if (allNetworks != null) {
                for (Network network : allNetworks) {
                    if (network == null) {
                        continue;
                    }
                    try {
                        boolean isActive = activeNetwork != null && activeNetwork.equals(network);
                        NetworkSnapshot snapshot = toSnapshot(cm.getNetworkCapabilities(network), isActive);
                        if (snapshot != null) {
                            allSnapshots.add(snapshot);
                        }
                    } catch (Throwable ignored) {
                        // Skip individual network whose capabilities cannot be queried.
                    }
                }
            }

            return resolveTransport(activeSnapshot, allSnapshots);
        } catch (Throwable ignored) {
            return TRANSPORT_OTHER;
        }
    }

    private static NetworkSnapshot toSnapshot(NetworkCapabilities capabilities, boolean isActive) {
        if (capabilities == null) {
            return null;
        }
        boolean hasInternet = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET);
        boolean isValidated = capabilities.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED);
        boolean isWifiOrEthernet = capabilities.hasTransport(NetworkCapabilities.TRANSPORT_WIFI)
                || capabilities.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET);
        boolean isCellular = capabilities.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR);
        boolean isVpn = capabilities.hasTransport(NetworkCapabilities.TRANSPORT_VPN);
        return new NetworkSnapshot(hasInternet, isValidated, isWifiOrEthernet, isCellular, isVpn, isActive);
    }
}
