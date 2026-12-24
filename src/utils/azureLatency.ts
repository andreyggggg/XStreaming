export interface AzureXcloudRegion {
  id: string;
  name: string;
  continent: 'EU' | 'US' | 'APAC' | 'LATAM';
  azureSlug: string;
  xcloudRegionName: string;
  probeUrl: string;
}

export interface AzureRegionLatencyResult {
  region: AzureXcloudRegion;
  medianMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  jitterMs: number | null;
  samples: number[];
  ok: boolean;
  error?: string;
}

/**
 * 20 verified Azure xCloud datacenter endpoints using AzureSpeed regional blob storage.
 * Probing these directly from the device measures real RTT from the user's personal IP
 * (avoiding continental CNAME collapse on *.core.gssv-play-prod.xboxlive.com).
 */
export const AZURE_XCLOUD_REGIONS: AzureXcloudRegion[] = [
  {id: 'polandcentral', name: 'Poland Central (Warsaw)', continent: 'EU', azureSlug: 'polandcentral', xcloudRegionName: 'PolandCentral', probeUrl: 'https://yh1polandcentral.blob.core.windows.net/public/latency-test.json'},
  {id: 'swedencentral', name: 'Sweden Central (Gävle)', continent: 'EU', azureSlug: 'swedencentral', xcloudRegionName: 'SwedenCentral', probeUrl: 'https://yh1swedencentral.blob.core.windows.net/public/latency-test.json'},
  {id: 'germanywestcentral', name: 'Germany West (Frankfurt)', continent: 'EU', azureSlug: 'germanywestcentral', xcloudRegionName: 'WestEurope', probeUrl: 'https://yh1germanywestcentral.blob.core.windows.net/public/latency-test.json'},
  {id: 'westeurope', name: 'West Europe (Netherlands)', continent: 'EU', azureSlug: 'westeurope', xcloudRegionName: 'WestEurope', probeUrl: 'https://yh1westeurope.blob.core.windows.net/public/latency-test.json'},
  {id: 'northeurope', name: 'North Europe (Ireland)', continent: 'EU', azureSlug: 'northeurope', xcloudRegionName: 'NorthEurope', probeUrl: 'https://yh1northeurope.blob.core.windows.net/public/latency-test.json'},
  {id: 'uksouth', name: 'UK South (London)', continent: 'EU', azureSlug: 'uksouth', xcloudRegionName: 'UKSouth', probeUrl: 'https://yh1uksouth.blob.core.windows.net/public/latency-test.json'},
  {id: 'francecentral', name: 'France Central (Paris)', continent: 'EU', azureSlug: 'francecentral', xcloudRegionName: 'WestEurope', probeUrl: 'https://yh1francecentral.blob.core.windows.net/public/latency-test.json'},
  {id: 'italynorth', name: 'Italy North (Milan)', continent: 'EU', azureSlug: 'italynorth', xcloudRegionName: 'WestEurope', probeUrl: 'https://yh1italynorth.blob.core.windows.net/public/latency-test.json'},
  {id: 'eastus', name: 'East US (Virginia)', continent: 'US', azureSlug: 'eastus', xcloudRegionName: 'EastUS', probeUrl: 'https://yh1eastus.blob.core.windows.net/public/latency-test.json'},
  {id: 'eastus2', name: 'East US 2 (Virginia)', continent: 'US', azureSlug: 'eastus2', xcloudRegionName: 'EastUS2', probeUrl: 'https://yh1eastus2.blob.core.windows.net/public/latency-test.json'},
  {id: 'northcentralus', name: 'North Central US (Illinois)', continent: 'US', azureSlug: 'northcentralus', xcloudRegionName: 'NorthCentralUS', probeUrl: 'https://yh1northcentralus.blob.core.windows.net/public/latency-test.json'},
  {id: 'southcentralus', name: 'South Central US (Texas)', continent: 'US', azureSlug: 'southcentralus', xcloudRegionName: 'SouthCentralUS', probeUrl: 'https://yh1southcentralus.blob.core.windows.net/public/latency-test.json'},
  {id: 'westus', name: 'West US (California)', continent: 'US', azureSlug: 'westus', xcloudRegionName: 'WestUS', probeUrl: 'https://yh1westus.blob.core.windows.net/public/latency-test.json'},
  {id: 'westus2', name: 'West US 2 (Washington)', continent: 'US', azureSlug: 'westus2', xcloudRegionName: 'WestUS2', probeUrl: 'https://yh1westus2.blob.core.windows.net/public/latency-test.json'},
  {id: 'japaneast', name: 'Japan East (Tokyo)', continent: 'APAC', azureSlug: 'japaneast', xcloudRegionName: 'JapanEast', probeUrl: 'https://yh1japaneast.blob.core.windows.net/public/latency-test.json'},
  {id: 'koreacentral', name: 'Korea Central (Seoul)', continent: 'APAC', azureSlug: 'koreacentral', xcloudRegionName: 'KoreaCentral', probeUrl: 'https://yh1koreacentral.blob.core.windows.net/public/latency-test.json'},
  {id: 'southeastasia', name: 'Southeast Asia (Singapore)', continent: 'APAC', azureSlug: 'southeastasia', xcloudRegionName: 'SoutheastAsia', probeUrl: 'https://yh1southeastasia.blob.core.windows.net/public/latency-test.json'},
  {id: 'australiaeast', name: 'Australia East (Sydney)', continent: 'APAC', azureSlug: 'australiaeast', xcloudRegionName: 'AustraliaEast', probeUrl: 'https://yh1australiaeast.blob.core.windows.net/public/latency-test.json'},
  {id: 'centralindia', name: 'Central India (Pune)', continent: 'APAC', azureSlug: 'centralindia', xcloudRegionName: 'CentralIndia', probeUrl: 'https://yh1centralindia.blob.core.windows.net/public/latency-test.json'},
  {id: 'brazilsouth', name: 'Brazil South (São Paulo)', continent: 'LATAM', azureSlug: 'brazilsouth', xcloudRegionName: 'BrazilSouth', probeUrl: 'https://yh1brazilsouth.blob.core.windows.net/public/latency-test.json'},
];

export function computeLatencyStats(samples: number[]): {
  medianMs: number | null;
  minMs: number | null;
  maxMs: number | null;
  jitterMs: number | null;
} {
  const valid = samples.filter(n => Number.isFinite(n) && n >= 0).sort((a, b) => a - b);
  if (valid.length === 0) {
    return {medianMs: null, minMs: null, maxMs: null, jitterMs: null};
  }
  const mid = Math.floor(valid.length / 2);
  const median =
    valid.length % 2 === 1 ? valid[mid] : (valid[mid - 1] + valid[mid]) / 2;
  const min = valid[0];
  const max = valid[valid.length - 1];
  const jitter = valid.length > 1 ? Math.round((max - min) * 10) / 10 : 0;
  return {
    medianMs: Math.round(median),
    minMs: Math.round(min),
    maxMs: Math.round(max),
    jitterMs: jitter,
  };
}

export function rankAzureRegions(
  results: AzureRegionLatencyResult[],
): AzureRegionLatencyResult[] {
  return [...results].sort((a, b) => {
    if (a.ok && !b.ok) return -1;
    if (!a.ok && b.ok) return 1;
    const am = a.medianMs ?? Number.POSITIVE_INFINITY;
    const bm = b.medianMs ?? Number.POSITIVE_INFINITY;
    if (am !== bm) return am - bm;
    const aj = a.jitterMs ?? Number.POSITIVE_INFINITY;
    const bj = b.jitterMs ?? Number.POSITIVE_INFINITY;
    return aj - bj;
  });
}

async function timedFetchProbe(url: string, timeoutMs: number): Promise<number> {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timer = controller ? setTimeout(() => controller.abort(), timeoutMs) : null;
  const cacheBust = `${url}${url.includes('?') ? '&' : '?'}_t=${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;
  const t0 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
  try {
    const res = await fetch(cacheBust, {
      method: 'GET',
      cache: 'no-store',
      signal: controller ? controller.signal : undefined,
    });
    // Consume tiny body to complete full HTTPS round-trip over keep-alive connection
    await res.text();
    const t1 = typeof performance !== 'undefined' && performance.now ? performance.now() : Date.now();
    return Math.max(1, t1 - t0);
  } finally {
    if (timer) {
      clearTimeout(timer);
    }
  }
}

export async function probeAzureRegion(
  region: AzureXcloudRegion,
  options: {probes?: number; timeoutMs?: number; warmup?: boolean} = {},
): Promise<AzureRegionLatencyResult> {
  const probes = options.probes ?? 3;
  const timeoutMs = options.timeoutMs ?? 4000;
  const warmup = options.warmup ?? true;
  const samples: number[] = [];

  try {
    if (warmup) {
      // Warm up DNS + TLS handshake so measured samples reflect true HTTP keep-alive RTT
      await timedFetchProbe(region.probeUrl, timeoutMs);
    }
    for (let i = 0; i < probes; i++) {
      const rtt = await timedFetchProbe(region.probeUrl, timeoutMs);
      samples.push(rtt);
    }
    const stats = computeLatencyStats(samples);
    return {
      region,
      ...stats,
      samples: samples.map(s => Math.round(s)),
      ok: stats.medianMs !== null,
    };
  } catch (e: any) {
    if (samples.length > 0) {
      const stats = computeLatencyStats(samples);
      return {
        region,
        ...stats,
        samples: samples.map(s => Math.round(s)),
        ok: stats.medianMs !== null,
      };
    }
    return {
      region,
      medianMs: null,
      minMs: null,
      maxMs: null,
      jitterMs: null,
      samples: [],
      ok: false,
      error: e?.name === 'AbortError' ? 'Timeout' : String(e?.message || 'Network error'),
    };
  }
}

export async function measureAllAzureRegions(options: {
  regions?: AzureXcloudRegion[];
  concurrency?: number;
  probes?: number;
  timeoutMs?: number;
  onProgress?: (completed: number, total: number, latest: AzureRegionLatencyResult) => void;
  signal?: {aborted: boolean};
} = {}): Promise<AzureRegionLatencyResult[]> {
  const regions = options.regions || AZURE_XCLOUD_REGIONS;
  const concurrency = Math.max(1, Math.min(6, options.concurrency ?? 4));
  const results: AzureRegionLatencyResult[] = [];
  let nextIdx = 0;
  let completed = 0;

  async function worker() {
    while (nextIdx < regions.length) {
      if (options.signal?.aborted) {
        return;
      }
      const idx = nextIdx++;
      const region = regions[idx];
      const res = await probeAzureRegion(region, {
        probes: options.probes ?? 3,
        timeoutMs: options.timeoutMs ?? 3500,
        warmup: true,
      });
      if (options.signal?.aborted) {
        return;
      }
      results.push(res);
      completed++;
      options.onProgress?.(completed, regions.length, res);
    }
  }

  const workers = Array.from({length: Math.min(concurrency, regions.length)}, () => worker());
  await Promise.all(workers);
  return rankAzureRegions(results);
}
