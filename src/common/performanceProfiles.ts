export type PerformanceProfileId =
  | 'ultra_low_latency'
  | 'adaptive'
  | 'max_stability'
  | 'diagnostic';

export type DecoderMode = 'standard' | 'low_latency' | 'ultra_low_latency';

export interface PerformanceProfileRuntimeConfig {
  id: PerformanceProfileId;
  decoderMode: DecoderMode;
  nativeLowLatencyDecoder: boolean;
  ipv4OnlyIce: boolean;
  opusFec: boolean;
  opusDtx: boolean;
  opusMaxBitrateBps: number;
  inputSmartDispatch: boolean;
  inputHeartbeatMs: number;
  pollingRate: number;
  webviewJitterTargetMs: number;
  audioJitterTargetMs: number;
  iceCandidatePoolSize: number;
  reconnectMaxAttempts: number;
  reconnectBaseDelayMs: number;
  showPerformance: boolean;
  showSessionReport: 'true' | 'false';
}

export interface PerformanceProfilePreset {
  id: PerformanceProfileId;
  labelKey: string;
  descriptionKey: string;
  runtime: PerformanceProfileRuntimeConfig;
  settingsPatch: Record<string, any>;
}

export const PERFORMANCE_PROFILES: Record<PerformanceProfileId, PerformanceProfilePreset> = {
  ultra_low_latency: {
    id: 'ultra_low_latency',
    labelKey: 'profile_ultra_low_latency',
    descriptionKey: 'profile_ultra_low_latency_desc',
    runtime: {
      id: 'ultra_low_latency',
      decoderMode: 'ultra_low_latency',
      nativeLowLatencyDecoder: true,
      ipv4OnlyIce: true,
      opusFec: true,
      opusDtx: false,
      opusMaxBitrateBps: 96000,
      inputSmartDispatch: true,
      inputHeartbeatMs: 180,
      pollingRate: 125,
      webviewJitterTargetMs: 12,
      audioJitterTargetMs: 25,
      iceCandidatePoolSize: 2,
      reconnectMaxAttempts: 12,
      reconnectBaseDelayMs: 600,
      showPerformance: false,
      showSessionReport: 'false',
    },
    settingsPatch: {
      performance_profile: 'ultra_low_latency',
      native_low_latency_decoder: true,
      decoder_mode: 'ultra_low_latency',
      ipv4_only_ice: true,
      opus_fec: true,
      opus_dtx: false,
      input_smart_dispatch: true,
      polling_rate: 125,
      webview_jitter_target_ms: 12,
      preferred_game_language: undefined,
    },
  },
  adaptive: {
    id: 'adaptive',
    labelKey: 'profile_adaptive',
    descriptionKey: 'profile_adaptive_desc',
    runtime: {
      id: 'adaptive',
      decoderMode: 'low_latency',
      nativeLowLatencyDecoder: true,
      ipv4OnlyIce: true,
      opusFec: true,
      opusDtx: false,
      opusMaxBitrateBps: 128000,
      inputSmartDispatch: true,
      inputHeartbeatMs: 200,
      pollingRate: 62.5,
      webviewJitterTargetMs: 24,
      audioJitterTargetMs: 35,
      iceCandidatePoolSize: 2,
      reconnectMaxAttempts: 16,
      reconnectBaseDelayMs: 800,
      showPerformance: false,
      showSessionReport: 'false',
    },
    settingsPatch: {
      performance_profile: 'adaptive',
      native_low_latency_decoder: true,
      decoder_mode: 'low_latency',
      ipv4_only_ice: true,
      opus_fec: true,
      opus_dtx: false,
      input_smart_dispatch: true,
      polling_rate: 62.5,
      webview_jitter_target_ms: 24,
    },
  },
  max_stability: {
    id: 'max_stability',
    labelKey: 'profile_max_stability',
    descriptionKey: 'profile_max_stability_desc',
    runtime: {
      id: 'max_stability',
      decoderMode: 'standard',
      nativeLowLatencyDecoder: false,
      ipv4OnlyIce: true,
      opusFec: true,
      opusDtx: false,
      opusMaxBitrateBps: 96000,
      inputSmartDispatch: true,
      inputHeartbeatMs: 150,
      pollingRate: 62.5,
      webviewJitterTargetMs: 48,
      audioJitterTargetMs: 50,
      iceCandidatePoolSize: 4,
      reconnectMaxAttempts: 24,
      reconnectBaseDelayMs: 1000,
      showPerformance: false,
      showSessionReport: 'false',
    },
    settingsPatch: {
      performance_profile: 'max_stability',
      native_low_latency_decoder: false,
      decoder_mode: 'standard',
      ipv4_only_ice: true,
      opus_fec: true,
      opus_dtx: false,
      input_smart_dispatch: true,
      polling_rate: 62.5,
      webview_jitter_target_ms: 48,
    },
  },
  diagnostic: {
    id: 'diagnostic',
    labelKey: 'profile_diagnostic',
    descriptionKey: 'profile_diagnostic_desc',
    runtime: {
      id: 'diagnostic',
      decoderMode: 'low_latency',
      nativeLowLatencyDecoder: true,
      ipv4OnlyIce: true,
      opusFec: true,
      opusDtx: false,
      opusMaxBitrateBps: 128000,
      inputSmartDispatch: true,
      inputHeartbeatMs: 200,
      pollingRate: 62.5,
      webviewJitterTargetMs: 24,
      audioJitterTargetMs: 35,
      iceCandidatePoolSize: 2,
      reconnectMaxAttempts: 16,
      reconnectBaseDelayMs: 800,
      showPerformance: true,
      showSessionReport: 'true',
    },
    settingsPatch: {
      performance_profile: 'diagnostic',
      native_low_latency_decoder: true,
      decoder_mode: 'low_latency',
      ipv4_only_ice: true,
      opus_fec: true,
      opus_dtx: false,
      input_smart_dispatch: true,
      polling_rate: 62.5,
      webview_jitter_target_ms: 24,
      show_performance: true,
      show_session_report: 'true',
      diagnostic_mode: true,
    },
  },
};

export function normalizePerformanceProfileId(value: any): PerformanceProfileId {
  if (
    value === 'ultra_low_latency' ||
    value === 'adaptive' ||
    value === 'max_stability' ||
    value === 'diagnostic'
  ) {
    return value;
  }
  return 'adaptive';
}

export function getPerformanceProfileConfig(profileId: any): PerformanceProfileRuntimeConfig {
  const id = normalizePerformanceProfileId(profileId);
  return PERFORMANCE_PROFILES[id].runtime;
}

export function buildSettingsForPerformanceProfile<T extends Record<string, any>>(
  currentSettings: T,
  profileId: PerformanceProfileId,
): T {
  const preset = PERFORMANCE_PROFILES[normalizePerformanceProfileId(profileId)];
  const next: Record<string, any> = {...currentSettings};
  for (const [key, value] of Object.entries(preset.settingsPatch)) {
    if (value !== undefined) {
      next[key] = value;
    }
  }
  if (preset.id !== 'diagnostic') {
    next.diagnostic_mode = false;
  }
  return next as T;
}
