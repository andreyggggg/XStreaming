import {
  AZURE_XCLOUD_REGIONS,
  computeLatencyStats,
  rankAzureRegions,
} from '../src/utils/azureLatency';

describe('azureLatency', () => {
  it('provides 20 distinct Azure xCloud blob endpoints', () => {
    expect(AZURE_XCLOUD_REGIONS.length).toBe(20);
    const ids = new Set(AZURE_XCLOUD_REGIONS.map(r => r.id));
    expect(ids.size).toBe(20);
    for (const r of AZURE_XCLOUD_REGIONS) {
      expect(r.probeUrl).toMatch(/^https:\/\/yh1[a-z0-9]+\.blob\.core\.windows\.net\/public\/latency-test\.json$/);
    }
  });

  it('computes median, min, max, and jitter accurately', () => {
    expect(computeLatencyStats([42, 30, 36])).toEqual({
      medianMs: 36,
      minMs: 30,
      maxMs: 42,
      jitterMs: 12,
    });
    expect(computeLatencyStats([])).toEqual({
      medianMs: null,
      minMs: null,
      maxMs: null,
      jitterMs: null,
    });
  });

  it('ranks fastest regions first and pushes failed probes to the bottom', () => {
    const ranked = rankAzureRegions([
      {region: AZURE_XCLOUD_REGIONS[0], medianMs: null, minMs: null, maxMs: null, jitterMs: null, samples: [], ok: false, error: 'Timeout'},
      {region: AZURE_XCLOUD_REGIONS[1], medianMs: 55, minMs: 50, maxMs: 60, jitterMs: 10, samples: [50, 55, 60], ok: true},
      {region: AZURE_XCLOUD_REGIONS[2], medianMs: 28, minMs: 26, maxMs: 30, jitterMs: 4, samples: [26, 28, 30], ok: true},
      {region: AZURE_XCLOUD_REGIONS[3], medianMs: 28, minMs: 22, maxMs: 36, jitterMs: 14, samples: [22, 28, 36], ok: true},
    ]);
    expect(ranked[0].region.id).toBe(AZURE_XCLOUD_REGIONS[2].id);
    expect(ranked[1].region.id).toBe(AZURE_XCLOUD_REGIONS[3].id);
    expect(ranked[2].region.id).toBe(AZURE_XCLOUD_REGIONS[1].id);
    expect(ranked[3].ok).toBe(false);
  });
});
