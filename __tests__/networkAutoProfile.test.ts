jest.mock('react-native', () => ({
  NativeModules: {
    AudioSettingModule: {
      getNetworkTransportSync: jest.fn(() => 'wifi'),
    },
  },
}));

import {NativeModules} from 'react-native';
import {
  applyAutoProfileIfNeeded,
  normalizeNetworkTransport,
  resolveAutoProfileForTransport,
  syncAutoPerformanceProfile,
} from '../src/common/networkAutoProfile';
import {buildSettingsForPerformanceProfile} from '../src/common/performanceProfiles';

const mockGetNetworkTransportSync =
  NativeModules.AudioSettingModule.getNetworkTransportSync as jest.Mock;

describe('networkAutoProfile', () => {
  beforeEach(() => {
    mockGetNetworkTransportSync.mockReset();
    mockGetNetworkTransportSync.mockReturnValue('wifi');
  });

  it('normalizes known transports and falls back to other for unknown values', () => {
    expect(normalizeNetworkTransport('wifi')).toBe('wifi');
    expect(normalizeNetworkTransport('cellular')).toBe('cellular');
    expect(normalizeNetworkTransport('other')).toBe('other');
    expect(normalizeNetworkTransport('none')).toBe('none');
    expect(normalizeNetworkTransport('unknown')).toBe('other');
    expect(normalizeNetworkTransport(undefined)).toBe('other');
  });

  it('resolves ultra_low_latency for wifi and applies expected tuning fields', () => {
    expect(resolveAutoProfileForTransport('wifi')).toBe('ultra_low_latency');

    const base = {
      auto_network_profile: true,
      ...buildSettingsForPerformanceProfile({}, 'adaptive'),
    };
    const result = applyAutoProfileIfNeeded(base, 'wifi');

    expect(result.changed).toBe(true);
    expect(result.appliedProfile).toBe('ultra_low_latency');
    expect(result.nextSettings.performance_profile).toBe('ultra_low_latency');
    expect(result.nextSettings.decoder_mode).toBe('ultra_low_latency');
    expect(result.nextSettings.polling_rate).toBe(125);
    expect(result.nextSettings.native_low_latency_decoder).toBe(true);
  });

  it('resolves adaptive for cellular and applies expected tuning fields', () => {
    expect(resolveAutoProfileForTransport('cellular')).toBe('adaptive');

    const base = {
      auto_network_profile: true,
      ...buildSettingsForPerformanceProfile({}, 'ultra_low_latency'),
    };
    const result = applyAutoProfileIfNeeded(base, 'cellular');

    expect(result.changed).toBe(true);
    expect(result.appliedProfile).toBe('adaptive');
    expect(result.nextSettings.performance_profile).toBe('adaptive');
    expect(result.nextSettings.decoder_mode).toBe('low_latency');
    expect(result.nextSettings.polling_rate).toBe(62.5);
    expect(result.nextSettings.native_low_latency_decoder).toBe(true);
  });

  it('returns null and leaves settings unchanged for other and none transports', () => {
    expect(resolveAutoProfileForTransport('other')).toBeNull();
    expect(resolveAutoProfileForTransport('none')).toBeNull();

    const base = {
      auto_network_profile: true,
      ...buildSettingsForPerformanceProfile({locale: 'ru'}, 'max_stability'),
    };

    const otherResult = applyAutoProfileIfNeeded(base, 'other');
    expect(otherResult.changed).toBe(false);
    expect(otherResult.appliedProfile).toBeNull();
    expect(otherResult.nextSettings).toBe(base);

    const noneResult = applyAutoProfileIfNeeded(base, 'none');
    expect(noneResult.changed).toBe(false);
    expect(noneResult.appliedProfile).toBeNull();
    expect(noneResult.nextSettings).toBe(base);
  });

  it('does not overwrite manual profile when auto_network_profile is false', () => {
    const manualSettings = {
      auto_network_profile: false,
      ...buildSettingsForPerformanceProfile({locale: 'ru'}, 'max_stability'),
    };

    const wifiResult = applyAutoProfileIfNeeded(manualSettings, 'wifi');
    expect(wifiResult.changed).toBe(false);
    expect(wifiResult.nextSettings.performance_profile).toBe('max_stability');

    const cellularResult = applyAutoProfileIfNeeded(manualSettings, 'cellular');
    expect(cellularResult.changed).toBe(false);
    expect(cellularResult.nextSettings.performance_profile).toBe('max_stability');

    const saveSettingsFn = jest.fn();
    const syncResult = syncAutoPerformanceProfile(
      () => manualSettings,
      saveSettingsFn,
      'wifi',
    );
    expect(syncResult.changed).toBe(false);
    expect(saveSettingsFn).not.toHaveBeenCalled();
  });

  it('is idempotent and does not call saveSettingsFn when target profile is already active', () => {
    let stored = {
      auto_network_profile: true,
      ...buildSettingsForPerformanceProfile({locale: 'ru'}, 'adaptive'),
    };
    const getSettingsFn = jest.fn(() => stored);
    const saveSettingsFn = jest.fn(next => {
      stored = next;
    });

    const first = syncAutoPerformanceProfile(
      getSettingsFn,
      saveSettingsFn,
      'wifi',
    );
    expect(first.changed).toBe(true);
    expect(first.appliedProfile).toBe('ultra_low_latency');
    expect(saveSettingsFn).toHaveBeenCalledTimes(1);

    const second = syncAutoPerformanceProfile(
      getSettingsFn,
      saveSettingsFn,
      'wifi',
    );
    expect(second.changed).toBe(false);
    expect(second.appliedProfile).toBe('ultra_low_latency');
    expect(saveSettingsFn).toHaveBeenCalledTimes(1);
  });

  it('syncAutoPerformanceProfile switches cellular -> wifi, keeps auto_network_profile true, and preserves user fields', () => {
    let stored: Record<string, any> = {
      locale: 'ru',
      region: 'PolandCentral',
      auto_network_profile: true,
      ...buildSettingsForPerformanceProfile(
        {locale: 'ru', region: 'PolandCentral'},
        'adaptive',
      ),
    };
    const saveSettingsFn = jest.fn(next => {
      stored = next;
    });

    mockGetNetworkTransportSync.mockReturnValue('cellular');
    const cellularSync = syncAutoPerformanceProfile(() => stored, saveSettingsFn);
    expect(cellularSync.changed).toBe(false);
    expect(cellularSync.transport).toBe('cellular');
    expect(saveSettingsFn).not.toHaveBeenCalled();

    mockGetNetworkTransportSync.mockReturnValue('wifi');
    const wifiSync = syncAutoPerformanceProfile(() => stored, saveSettingsFn);
    expect(wifiSync.changed).toBe(true);
    expect(wifiSync.transport).toBe('wifi');
    expect(wifiSync.appliedProfile).toBe('ultra_low_latency');
    expect(saveSettingsFn).toHaveBeenCalledTimes(1);
    expect(stored.auto_network_profile).toBe(true);
    expect(stored.performance_profile).toBe('ultra_low_latency');
    expect(stored.decoder_mode).toBe('ultra_low_latency');
    expect(stored.polling_rate).toBe(125);
    expect(stored.native_low_latency_decoder).toBe(true);
    expect(stored.locale).toBe('ru');
    expect(stored.region).toBe('PolandCentral');
  });
});
