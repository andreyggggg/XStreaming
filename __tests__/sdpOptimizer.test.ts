import {
  injectVideoBitrateInSdp,
  optimizeOpusAudioInSdp,
  optimizeSdpOffer,
  reorderVideoCodecsInSdp,
  shouldAcceptIceCandidate,
} from '../src/webrtc/sdpOptimizer';

const SAMPLE_SDP = [
  'v=0',
  'o=- 12345 2 IN IP4 127.0.0.1',
  's=-',
  't=0 0',
  'm=video 9 UDP/TLS/RTP/SAVPF 96 97 98 99 100 101 102 103',
  'c=IN IP4 0.0.0.0',
  'a=rtpmap:96 VP8/90000',
  'a=rtpmap:97 rtx/90000',
  'a=fmtp:97 apt=96',
  'a=rtpmap:98 VP9/90000',
  'a=rtpmap:99 rtx/90000',
  'a=fmtp:99 apt=98',
  'a=rtpmap:100 H264/90000',
  'a=fmtp:100 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=42001f',
  'a=rtpmap:101 rtx/90000',
  'a=fmtp:101 apt=100',
  'a=rtpmap:102 H264/90000',
  'a=fmtp:102 level-asymmetry-allowed=1;packetization-mode=1;profile-level-id=4d0032',
  'a=rtpmap:103 rtx/90000',
  'a=fmtp:103 apt=102',
  'm=audio 9 UDP/TLS/RTP/SAVPF 111',
  'c=IN IP4 0.0.0.0',
  'a=rtpmap:111 opus/48000/2',
  'a=fmtp:111 minptime=10;useinbandfec=1',
  '',
].join('\r\n');

describe('sdpOptimizer', () => {
  it('prioritizes exact H264 High profile (4d) with its RTX payload ahead of Baseline (420)', () => {
    const out = reorderVideoCodecsInSdp(SAMPLE_SDP, 'video/H264-4d');
    const videoLine = out.split('\r\n').find(l => l.startsWith('m=video '));
    expect(videoLine).toBe('m=video 9 UDP/TLS/RTP/SAVPF 102 103 100 101 96 97 98 99');
  });

  it('handles non-H264 codecs (VP9) cleanly without returning undefined', () => {
    const out = reorderVideoCodecsInSdp(SAMPLE_SDP, 'VP9');
    expect(typeof out).toBe('string');
    const videoLine = out.split('\r\n').find(l => l.startsWith('m=video '));
    expect(videoLine).toBe('m=video 9 UDP/TLS/RTP/SAVPF 98 99 96 97 100 101 102 103');
  });

  it('injects b=AS and x-google bitrate hints without duplicate semicolons', () => {
    const ordered = reorderVideoCodecsInSdp(SAMPLE_SDP, 'H264-4d');
    const out = injectVideoBitrateInSdp(ordered, 20000);
    expect(out).toContain('b=AS:20000');
    expect(out).toContain('x-google-max-bitrate=20000');
    expect(out).not.toContain(';;');
  });

  it('tunes Opus audio safely even when fmtp line is absent', () => {
    const noFmtp = SAMPLE_SDP.replace('a=fmtp:111 minptime=10;useinbandfec=1\r\n', '');
    const out = optimizeOpusAudioInSdp(noFmtp, {
      enableStereoAudio: true,
      opusFec: true,
      opusDtx: false,
      opusMaxBitrateBps: 128000,
    });
    expect(out).toContain('a=fmtp:111 ');
    expect(out).toContain('stereo=1');
    expect(out).toContain('useinbandfec=1');
    expect(out).toContain('usedtx=0');
    expect(out).toContain('maxaveragebitrate=128000');
  });

  it('filters IPv6 ICE candidates in ipv4Only mode while preserving IPv4', () => {
    const v4 = 'candidate:1 1 UDP 2122260223 192.168.1.10 54321 typ host';
    const v6 = 'candidate:2 1 UDP 2122260223 2001:db8::1 54321 typ host';
    const mdns = 'candidate:3 1 UDP 2122260223 abcdef.local 54321 typ host';
    expect(shouldAcceptIceCandidate(v4, true)).toBe(true);
    expect(shouldAcceptIceCandidate(v6, true)).toBe(false);
    expect(shouldAcceptIceCandidate(v6, false)).toBe(true);
    expect(shouldAcceptIceCandidate(mdns, true)).toBe(true);
    expect(shouldAcceptIceCandidate('a=end-of-candidates', true)).toBe(false);
    expect(shouldAcceptIceCandidate('candidate:4 1 UDP 123 1.2.3.4 9999 typ host tcptype passive', false)).toBe(false);
  });

  it('runs full optimizeSdpOffer pipeline end-to-end', () => {
    const out = optimizeSdpOffer(SAMPLE_SDP, {
      codec: 'H264-4d',
      maxVideoBitrateKbps: 15000,
      enableStereoAudio: true,
      opusFec: true,
      opusDtx: false,
    });
    expect(out).toContain('m=video 9 UDP/TLS/RTP/SAVPF 102 103');
    expect(out).toContain('b=AS:15000');
    expect(out).toContain('stereo=1');
  });
});
