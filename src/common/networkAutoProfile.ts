import {NativeModules} from 'react-native';
import {
  PERFORMANCE_PROFILES,
  buildSettingsForPerformanceProfile,
  type PerformanceProfileId,
} from './performanceProfiles';

export type NetworkTransportType = 'wifi' | 'cellular' | 'other' | 'none';

export const NETWORK_TRANSPORT_CHANGED_EVENT =
  'XStreamingNetworkTransportChanged';

export function normalizeNetworkTransport(value: any): NetworkTransportType {
  if (
    value === 'wifi' ||
    value === 'cellular' ||
    value === 'other' ||
    value === 'none'
  ) {
    return value;
  }
  return 'other';
}

export function resolveAutoProfileForTransport(
  transport: NetworkTransportType,
): PerformanceProfileId | null {
  if (transport === 'wifi') {
    return 'ultra_low_latency';
  }
  if (transport === 'cellular') {
    return 'adaptive';
  }
  return null;
}

export function applyAutoProfileIfNeeded<T extends Record<string, any>>(
  currentSettings: T,
  transport: NetworkTransportType,
): {
  changed: boolean;
  nextSettings: T;
  appliedProfile: PerformanceProfileId | null;
} {
  if (!currentSettings?.auto_network_profile) {
    return {
      changed: false,
      nextSettings: currentSettings,
      appliedProfile: null,
    };
  }

  const target = resolveAutoProfileForTransport(transport);
  if (!target) {
    return {
      changed: false,
      nextSettings: currentSettings,
      appliedProfile: null,
    };
  }

  const candidate = buildSettingsForPerformanceProfile(currentSettings, target);
  (candidate as Record<string, any>).auto_network_profile = true;

  const patch = PERFORMANCE_PROFILES[target].settingsPatch;
  let hasDiff = false;
  for (const [key, value] of Object.entries(patch)) {
    if (value !== undefined && currentSettings[key] !== candidate[key]) {
      hasDiff = true;
      break;
    }
  }
  if (
    !hasDiff &&
    currentSettings.diagnostic_mode !== candidate.diagnostic_mode
  ) {
    hasDiff = true;
  }

  if (!hasDiff) {
    return {
      changed: false,
      nextSettings: currentSettings,
      appliedProfile: target,
    };
  }

  return {
    changed: true,
    nextSettings: candidate,
    appliedProfile: target,
  };
}

export function getCurrentNetworkTransport(): NetworkTransportType {
  try {
    const raw =
      NativeModules?.AudioSettingModule?.getNetworkTransportSync?.();
    return normalizeNetworkTransport(raw);
  } catch {
    return 'other';
  }
}

export function syncAutoPerformanceProfile(
  getSettingsFn: () => any,
  saveSettingsFn: (settings: any) => void,
  overrideTransport?: NetworkTransportType,
): {
  changed: boolean;
  transport: NetworkTransportType;
  appliedProfile: PerformanceProfileId | null;
} {
  const transport =
    overrideTransport !== undefined
      ? normalizeNetworkTransport(overrideTransport)
      : getCurrentNetworkTransport();
  const currentSettings = getSettingsFn();
  const result = applyAutoProfileIfNeeded(currentSettings, transport);
  if (result.changed) {
    saveSettingsFn(result.nextSettings);
  }
  return {
    changed: result.changed,
    transport,
    appliedProfile: result.appliedProfile,
  };
}
