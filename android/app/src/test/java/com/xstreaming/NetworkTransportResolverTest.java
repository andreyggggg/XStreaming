package com.xstreaming;

import static org.junit.Assert.assertEquals;

import com.xstreaming.NetworkTransportResolver.NetworkSnapshot;
import java.util.Arrays;
import java.util.Collections;
import org.junit.Test;

public class NetworkTransportResolverTest {
    @Test
    public void directWifiWithBackgroundCellularPrefersWifi() {
        NetworkSnapshot activeWifi = new NetworkSnapshot(true, true, true, false, false, true);
        NetworkSnapshot backgroundCellular = new NetworkSnapshot(true, true, false, true, false, false);

        assertEquals(
                NetworkTransportResolver.TRANSPORT_WIFI,
                NetworkTransportResolver.resolveTransport(
                        activeWifi,
                        Arrays.asList(backgroundCellular, activeWifi)));
    }

    @Test
    public void activeVpnWithoutWifiFlagStillPrefersValidatedWifiOverAlwaysOnCellular() {
        NetworkSnapshot activeVpn = new NetworkSnapshot(true, true, false, false, true, true);
        NetworkSnapshot cellular = new NetworkSnapshot(true, true, false, true, false, false);
        NetworkSnapshot wifi = new NetworkSnapshot(true, true, true, false, false, false);

        assertEquals(
                NetworkTransportResolver.TRANSPORT_WIFI,
                NetworkTransportResolver.resolveTransport(
                        activeVpn,
                        Arrays.asList(activeVpn, cellular, wifi)));
    }

    @Test
    public void activeVpnWithWifiFlagAndBackgroundCellularPrefersWifi() {
        NetworkSnapshot activeVpnWithWifi = new NetworkSnapshot(true, true, true, false, true, true);
        NetworkSnapshot cellular = new NetworkSnapshot(true, true, false, true, false, false);

        assertEquals(
                NetworkTransportResolver.TRANSPORT_WIFI,
                NetworkTransportResolver.resolveTransport(
                        activeVpnWithWifi,
                        Arrays.asList(activeVpnWithWifi, cellular)));
    }

    @Test
    public void activeVpnWithOnlyCellularInAllNetworksResolvesCellular() {
        NetworkSnapshot activeVpn = new NetworkSnapshot(true, true, false, false, true, true);
        NetworkSnapshot cellular = new NetworkSnapshot(true, true, false, true, false, false);

        assertEquals(
                NetworkTransportResolver.TRANSPORT_CELLULAR,
                NetworkTransportResolver.resolveTransport(
                        activeVpn,
                        Arrays.asList(activeVpn, cellular)));
    }

    @Test
    public void directCellularWithoutVpnOrWifiResolvesCellular() {
        NetworkSnapshot activeCellular = new NetworkSnapshot(true, true, false, true, false, true);

        assertEquals(
                NetworkTransportResolver.TRANSPORT_CELLULAR,
                NetworkTransportResolver.resolveTransport(
                        activeCellular,
                        Collections.singletonList(activeCellular)));
    }

    @Test
    public void activeVpnWithUnvalidatedWifiAndCellularPrefersWifi() {
        NetworkSnapshot activeVpn = new NetworkSnapshot(true, true, false, false, true, true);
        NetworkSnapshot unvalidatedWifi = new NetworkSnapshot(true, false, true, false, false, false);
        NetworkSnapshot cellular = new NetworkSnapshot(true, true, false, true, false, false);

        assertEquals(
                NetworkTransportResolver.TRANSPORT_WIFI,
                NetworkTransportResolver.resolveTransport(
                        activeVpn,
                        Arrays.asList(activeVpn, cellular, unvalidatedWifi)));
    }

    @Test
    public void nullActiveNetworkWithWifiAndCellularInAllNetworksPrefersWifi() {
        NetworkSnapshot cellular = new NetworkSnapshot(true, true, false, true, false, false);
        NetworkSnapshot wifi = new NetworkSnapshot(true, true, true, false, false, false);

        assertEquals(
                NetworkTransportResolver.TRANSPORT_WIFI,
                NetworkTransportResolver.resolveTransport(
                        null,
                        Arrays.asList(cellular, wifi)));
    }

    @Test
    public void noNetworksOrNoInternetResolvesNone() {
        assertEquals(
                NetworkTransportResolver.TRANSPORT_NONE,
                NetworkTransportResolver.resolveTransport(null, Collections.emptyList()));
        assertEquals(
                NetworkTransportResolver.TRANSPORT_NONE,
                NetworkTransportResolver.resolveTransport(null, null));

        NetworkSnapshot offlineWifi = new NetworkSnapshot(false, false, true, false, false, false);
        NetworkSnapshot offlineCellular = new NetworkSnapshot(false, false, false, true, false, false);
        assertEquals(
                NetworkTransportResolver.TRANSPORT_NONE,
                NetworkTransportResolver.resolveTransport(
                        null,
                        Arrays.asList(offlineWifi, offlineCellular)));

        NetworkSnapshot inactiveActivePlaceholder = new NetworkSnapshot(false, false, false, false, false, true);
        assertEquals(
                NetworkTransportResolver.TRANSPORT_NONE,
                NetworkTransportResolver.resolveTransport(
                        inactiveActivePlaceholder,
                        Collections.singletonList(inactiveActivePlaceholder)));
    }
}
