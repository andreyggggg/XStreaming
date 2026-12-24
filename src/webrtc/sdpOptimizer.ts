export interface SdpOptimizeOptions {
  codec?: string;
  maxVideoBitrateKbps?: number;
  minVideoBitrateKbps?: number;
  startVideoBitrateKbps?: number;
  enableStereoAudio?: boolean;
  opusFec?: boolean;
  opusDtx?: boolean;
  opusMaxBitrateBps?: number;
}

const CODEC_NAME_ALIASES: Record<string, string[]> = {
  H264: ['H264'],
  H265: ['H265', 'HEVC'],
  HEVC: ['HEVC', 'H265'],
  VP8: ['VP8'],
  VP9: ['VP9'],
  AV1: ['AV1', 'AV1X'],
};

function detectLineEnding(sdp: string): string {
  return sdp.includes('\r\n') ? '\r\n' : '\n';
}

function splitSdpSections(sdp: string): string[] {
  const eol = detectLineEnding(sdp);
  const lines = sdp.split(/\r?\n/);
  const sections: string[] = [];
  let current: string[] = [];
  for (const line of lines) {
    if (line.startsWith('m=') && current.length > 0) {
      sections.push(current.join(eol));
      current = [line];
    } else {
      current.push(line);
    }
  }
  if (current.length > 0) {
    sections.push(current.join(eol));
  }
  return sections;
}

function parseFmtpParams(raw: string): Map<string, string> {
  const map = new Map<string, string>();
  for (const part of raw.split(';')) {
    const trimmed = part.trim();
    if (!trimmed) {
      continue;
    }
    const eq = trimmed.indexOf('=');
    if (eq === -1) {
      map.set(trimmed, '');
    } else {
      map.set(trimmed.slice(0, eq).trim(), trimmed.slice(eq + 1).trim());
    }
  }
  return map;
}

function serializeFmtpParams(map: Map<string, string>): string {
  const parts: string[] = [];
  map.forEach((v, k) => {
    parts.push(v === '' ? k : `${k}=${v}`);
  });
  return parts.join(';');
}

/**
 * Reorders video payload types in the m=video line according to codec preference
 * (e.g. "video/H264-640c", "H264-4d", "video/H264-42e", "H265", "VP9", "AV1").
 * Always returns a valid SDP string (never undefined).
 */
export function reorderVideoCodecsInSdp(sdp: string, codecSetting?: string): string {
  if (!sdp || !codecSetting || codecSetting === 'auto' || codecSetting === 'default') {
    return sdp;
  }

  let normalized = codecSetting.trim();
  if (normalized.toLowerCase().startsWith('video/')) {
    normalized = normalized.slice(6);
  }
  const dashIdx = normalized.indexOf('-');
  const rawCodec = (dashIdx >= 0 ? normalized.slice(0, dashIdx) : normalized).toUpperCase();
  const profilePrefix = dashIdx >= 0 ? normalized.slice(dashIdx + 1).toLowerCase().trim() : '';
  const targetNames = CODEC_NAME_ALIASES[rawCodec] || [rawCodec];

  const eol = detectLineEnding(sdp);
  const sections = splitSdpSections(sdp);
  let changed = false;

  const updated = sections.map(section => {
    if (!section.startsWith('m=video ')) {
      return section;
    }
    const lines = section.split(/\r?\n/);
    const mParts = lines[0].split(' ');
    if (mParts.length < 4) {
      return section;
    }
    const header = mParts.slice(0, 3);
    const payloads = mParts.slice(3);

    const ptToCodec = new Map<string, string>();
    const ptToFmtp = new Map<string, string>();
    const rtxAptToPt = new Map<string, string[]>();

    for (const line of lines) {
      const rtpmap = /^a=rtpmap:(\d+)\s+([^/\s]+)/i.exec(line);
      if (rtpmap) {
        ptToCodec.set(rtpmap[1], rtpmap[2].toUpperCase());
        continue;
      }
      const fmtp = /^a=fmtp:(\d+)\s+(.+)$/i.exec(line);
      if (fmtp) {
        ptToFmtp.set(fmtp[1], fmtp[2]);
        const apt = /\bapt=(\d+)\b/i.exec(fmtp[2]);
        if (apt) {
          const list = rtxAptToPt.get(apt[1]) || [];
          list.push(fmtp[1]);
          rtxAptToPt.set(apt[1], list);
        }
      }
    }

    const exactMatches: string[] = [];
    const codecMatches: string[] = [];

    for (const pt of payloads) {
      const cname = ptToCodec.get(pt);
      if (!cname || !targetNames.includes(cname)) {
        continue;
      }
      if (profilePrefix) {
        const fmtpStr = (ptToFmtp.get(pt) || '').toLowerCase();
        const profMatch = /profile-level-id=([0-9a-f]+)/i.exec(fmtpStr);
        if (profMatch && profMatch[1].startsWith(profilePrefix)) {
          exactMatches.push(pt);
        } else {
          codecMatches.push(pt);
        }
      } else {
        exactMatches.push(pt);
      }
    }

    const prioritizedPrimary = [...exactMatches, ...codecMatches];
    if (prioritizedPrimary.length === 0) {
      return section;
    }

    const ordered: string[] = [];
    const seen = new Set<string>();
    const pushWithRtx = (pt: string) => {
      if (!seen.has(pt)) {
        seen.add(pt);
        ordered.push(pt);
      }
      const rtxPts = rtxAptToPt.get(pt) || [];
      for (const rpt of rtxPts) {
        if (!seen.has(rpt) && payloads.includes(rpt)) {
          seen.add(rpt);
          ordered.push(rpt);
        }
      }
    };

    for (const pt of prioritizedPrimary) {
      pushWithRtx(pt);
    }
    for (const pt of payloads) {
      if (!seen.has(pt)) {
        seen.add(pt);
        ordered.push(pt);
      }
    }

    lines[0] = [...header, ...ordered].join(' ');
    changed = true;
    return lines.join(eol);
  });

  return changed ? updated.join(eol) : sdp;
}

/**
 * Injects video bitrate hints (b=AS and x-google-*-bitrate) into m=video safely,
 * avoiding duplicate semicolons or invalid syntax.
 */
export function injectVideoBitrateInSdp(
  sdp: string,
  maxBitrateKbps?: number,
  minBitrateKbps?: number,
  startBitrateKbps?: number,
): string {
  if (!sdp || !maxBitrateKbps || maxBitrateKbps <= 0) {
    return sdp;
  }

  const maxKbps = Math.round(Math.max(1000, Math.min(50000, maxBitrateKbps)));
  const minKbps = minBitrateKbps && minBitrateKbps > 0
    ? Math.round(Math.min(maxKbps, minBitrateKbps))
    : Math.round(Math.max(1000, maxKbps * 0.35));
  const startKbps = startBitrateKbps && startBitrateKbps > 0
    ? Math.round(Math.min(maxKbps, Math.max(minKbps, startBitrateKbps)))
    : Math.round(maxKbps * 0.75);

  const eol = detectLineEnding(sdp);
  const sections = splitSdpSections(sdp);

  const updated = sections.map(section => {
    if (!section.startsWith('m=video ')) {
      return section;
    }
    const lines = section.split(/\r?\n/);
    const mParts = lines[0].split(' ');
    const primaryVideoPt = mParts.length >= 4 ? mParts[3] : null;

    // Update or insert b=AS right after c=IN (or after m=video if no c= line)
    let hasBAs = false;
    let cLineIdx = -1;
    let primaryFmtpIdx = -1;
    let primaryRtpmapIdx = -1;

    for (let i = 0; i < lines.length; i++) {
      const line = lines[i];
      if (line.startsWith('b=AS:')) {
        lines[i] = `b=AS:${maxKbps}`;
        hasBAs = true;
      } else if (line.startsWith('c=IN ') && cLineIdx === -1) {
        cLineIdx = i;
      }
      if (primaryVideoPt) {
        if (line.startsWith(`a=fmtp:${primaryVideoPt} `)) {
          primaryFmtpIdx = i;
        } else if (line.startsWith(`a=rtpmap:${primaryVideoPt} `)) {
          primaryRtpmapIdx = i;
        }
      }
    }

    if (primaryVideoPt && primaryFmtpIdx !== -1) {
      const prefix = `a=fmtp:${primaryVideoPt} `;
      const params = parseFmtpParams(lines[primaryFmtpIdx].slice(prefix.length));
      params.set('x-google-min-bitrate', String(minKbps));
      params.set('x-google-start-bitrate', String(startKbps));
      params.set('x-google-max-bitrate', String(maxKbps));
      lines[primaryFmtpIdx] = prefix + serializeFmtpParams(params);
    } else if (primaryVideoPt && primaryRtpmapIdx !== -1) {
      lines.splice(
        primaryRtpmapIdx + 1,
        0,
        `a=fmtp:${primaryVideoPt} x-google-min-bitrate=${minKbps};x-google-start-bitrate=${startKbps};x-google-max-bitrate=${maxKbps}`,
      );
      if (cLineIdx > primaryRtpmapIdx) {
        cLineIdx++;
      }
    }

    if (!hasBAs) {
      const insertAt = cLineIdx >= 0 ? cLineIdx + 1 : 1;
      lines.splice(insertAt, 0, `b=AS:${maxKbps}`);
    }

    return lines.join(eol);
  });

  return updated.join(eol);
}

/**
 * Safely tunes Opus fmtp parameters (stereo, minptime, FEC, DTX, maxaveragebitrate).
 * Never throws when opus/fmtp is absent.
 */
export function optimizeOpusAudioInSdp(
  sdp: string,
  options: {
    enableStereoAudio?: boolean;
    opusFec?: boolean;
    opusDtx?: boolean;
    opusMaxBitrateBps?: number;
  } = {},
): string {
  if (!sdp) {
    return sdp;
  }

  const eol = detectLineEnding(sdp);
  const lines = sdp.split(/\r?\n/);
  let opusPt: string | null = null;
  let opusRtpmapIdx = -1;

  for (let i = 0; i < lines.length; i++) {
    const match = /^a=rtpmap:(\d+)\s+opus\/48000(?:\/2)?/i.exec(lines[i]);
    if (match) {
      opusPt = match[1];
      opusRtpmapIdx = i;
      break;
    }
  }

  if (!opusPt) {
    return sdp;
  }

  const fmtpPrefix = `a=fmtp:${opusPt} `;
  let fmtpIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    if (lines[i].startsWith(fmtpPrefix)) {
      fmtpIdx = i;
      break;
    }
  }

  const params = fmtpIdx >= 0 ? parseFmtpParams(lines[fmtpIdx].slice(fmtpPrefix.length)) : new Map<string, string>();
  params.set('minptime', '10');
  params.set('useinbandfec', options.opusFec === false ? '0' : '1');
  if (options.enableStereoAudio !== false) {
    params.set('stereo', '1');
    params.set('sprop-stereo', '1');
  }
  if (typeof options.opusDtx === 'boolean') {
    params.set('usedtx', options.opusDtx ? '1' : '0');
  }
  if (options.opusMaxBitrateBps && options.opusMaxBitrateBps > 0) {
    params.set('maxaveragebitrate', String(Math.round(options.opusMaxBitrateBps)));
  }

  const newLine = fmtpPrefix + serializeFmtpParams(params);
  if (fmtpIdx >= 0) {
    lines[fmtpIdx] = newLine;
  } else if (opusRtpmapIdx >= 0) {
    lines.splice(opusRtpmapIdx + 1, 0, newLine);
  }

  return lines.join(eol);
}

/**
 * Checks whether an ICE candidate string should be accepted under IPv4-only mode.
 * Filters IPv6 host/srflx/relay candidates that cause black-screen stalls on mobile VPNs/IPv6 routes.
 */
export function shouldAcceptIceCandidate(candidateLine: string, ipv4Only: boolean): boolean {
  if (!candidateLine || typeof candidateLine !== 'string') {
    return false;
  }
  if (candidateLine.includes('a=end-of-candidates')) {
    return false;
  }
  if (candidateLine.includes('UDP') && candidateLine.includes('tcptype')) {
    return false;
  }
  if (!ipv4Only) {
    return true;
  }
  // Standard candidate format: candidate:<foundation> <component> <protocol> <priority> <ip> <port> ...
  const normalized = candidateLine.startsWith('a=') ? candidateLine.slice(2) : candidateLine;
  const parts = normalized.trim().split(/\s+/);
  if (parts.length < 6 || !parts[0].startsWith('candidate:')) {
    return true;
  }
  const ip = parts[4];
  // Reject IPv6 addresses (contain ':') while allowing IPv4 and .local mDNS hostnames
  if (ip.includes(':')) {
    return false;
  }
  return true;
}

export function optimizeSdpOffer(sdp: string, options: SdpOptimizeOptions = {}): string {
  if (!sdp || typeof sdp !== 'string') {
    return sdp;
  }
  try {
    let result = sdp;
    if (options.codec) {
      result = reorderVideoCodecsInSdp(result, options.codec);
    }
    if (options.maxVideoBitrateKbps && options.maxVideoBitrateKbps > 0) {
      result = injectVideoBitrateInSdp(
        result,
        options.maxVideoBitrateKbps,
        options.minVideoBitrateKbps,
        options.startVideoBitrateKbps,
      );
    }
    result = optimizeOpusAudioInSdp(result, {
      enableStereoAudio: options.enableStereoAudio,
      opusFec: options.opusFec,
      opusDtx: options.opusDtx,
      opusMaxBitrateBps: options.opusMaxBitrateBps,
    });
    return result;
  } catch {
    return sdp;
  }
}
