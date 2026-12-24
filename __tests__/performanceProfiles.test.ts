import {
  buildSettingsForPerformanceProfile,
  getPerformanceProfileConfig,
  normalizePerformanceProfileId,
  PERFORMANCE_PROFILES,
} from '../src/common/performanceProfiles';

describe('performanceProfiles', () => {
  it('defines all four required Android profiles', () => {
    expect(Object.keys(PERFORMANCE_PROFILES).sort()).toEqual([
      'adaptive',
      'diagnostic',
      'max_stability',
      'ultra_low_latency',
    ]);
  });

  it('normalizes unknown profile values to adaptive', () => {
    expect(normalizePerformanceProfileId('invalid')).toBe('adaptive');
    expect(normalizePerformanceProfileId(undefined)).toBe('adaptive');
    expect(normalizePerformanceProfileId('ultra_low_latency')).toBe('ultra_low_latency');
  });

  it('applies ultra_low_latency atomically without overwriting user locale/region/theme', () => {
    const base = {
      locale: 'ru',
      theme: 'dark',
      force_region_ip: '45.134.212.66',
      performance_profile: 'adaptive',
      decoder_mode: 'low_latency',
      native_low_latency_decoder: false,
      polling_rate: 62.5,
      diagnostic_mode: true,
    };

    const next = buildSettingsForPerformanceProfile(base, 'ultra_low_latency');
    expect(next.locale).toBe('ru');
    expect(next.theme).toBe('dark');
    expect(next.force_region_ip).toBe('45.134.212.66');
    expect(next.performance_profile).toBe('ultra_low_latency');
    expect(next.decoder_mode).toBe('ultra_low_latency');
    expect(next.native_low_latency_decoder).toBe(true);
    expect(next.polling_rate).toBe(125);
    expect(next.diagnostic_mode).toBe(false);
  });

  it('enables HUD and session report in diagnostic mode', () => {
    const diag = getPerformanceProfileConfig('diagnostic');
    expect(diag.showPerformance).toBe(true);
    expect(diag.showSessionReport).toBe('true');

    const next = buildSettingsForPerformanceProfile({locale: 'en'}, 'diagnostic');
    expect(next.show_performance).toBe(true);
    expect(next.diagnostic_mode).toBe(true);
  });
});
