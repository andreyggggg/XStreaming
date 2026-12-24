import {
  RTCPeerConnection,
  RTCSessionDescription,
  RTCIceCandidate,
} from 'react-native-webrtc';
import * as sdpTransform from 'sdp-transform';

import InputChannel from './Channel/Input';
import ControlChannel from './Channel/Control';
import MessageChannel from './Channel/Message';
import ChatChannel from './Channel/Chat';

import GamepadDriver from './Driver/Gamepad';

import {getSettings} from '../store/settingStore';
import {getServerData} from '../store/serverStore';
import {
  optimizeSdpOffer,
  shouldAcceptIceCandidate,
} from './sdpOptimizer';
import {getPerformanceProfileConfig} from '../common/performanceProfiles';

const DEFAULT_SUPPORTED_SYSTEM_UIS = [10, 19, 31, 27, 32, 42, -44, 40, 41, -43];

class webRTCClient {
  _webrtcClient: RTCPeerConnection | undefined;
  _iceCandidates: Array<RTCIceCandidate> = [];
  _lastStat: any = null;
  _ipv4OnlyIce = true;
  _inputSmartDispatch = true;
  _inputHeartbeatMs = 200;

  _inputDriver: any = undefined;

  _webrtcConfiguration = {
    iceServers: [
      {
        urls: 'stun:worldaz.relay.teams.microsoft.com:3478',
      },
      {
        urls: 'stun:stun.l.google.com:19302',
      },
      {
        urls: 'stun:stun1.l.google.com:19302',
      },
      {
        urls: 'stun:relay1.expressturn.com',
      },
      {
        urls: 'stun:relay2.expressturn.com',
      },
      {
        urls: 'stun:stun.kinesisvideo.us-east-1.amazonaws.com:443',
      },
      {
        urls: 'stun:stun.douyucdn.cn:18000',
      },
    ],
  };

  _webrtcDataChannelsConfig: any = {
    input: {
      ordered: true,
      protocol: '1.0',
    },
    chat: {
      protocol: 'chatV1',
    },
    control: {
      protocol: 'controlV1',
    },
    message: {
      protocol: 'messageV1',
    },
  };

  _webrtcStates = {
    iceGathering: 'open',
    iceConnection: 'open',
    iceCandidates: [],
    streamConnection: 'open',
  };

  _webrtcDataChannels: any = {};
  _webrtcChannelProcessors: any = {};

  _isResetting = false;
  _gamepad_deadzone = 0.2;
  _coop = false;
  _custom_gamepad_mapping: any = null;
  _gpState: any = {
    A: 0,
    B: 0,
    X: 0,
    Y: 0,
    LeftShoulder: 0,
    RightShoulder: 0,
    LeftTrigger: 0,
    RightTrigger: 0,
    View: 0,
    Menu: 0,
    LeftThumb: 0,
    RightThumb: 0,
    DPadUp: 0,
    DPadDown: 0,
    DPadLeft: 0,
    DPadRight: 0,
    Nexus: 0,
    LeftThumbXAxis: 0.0,
    LeftThumbYAxis: 0.0,
    RightThumbXAxis: 0.0,
    RightThumbYAxis: 0.0,
  };
  _polling_rate = 62.5;
  _maxTouchPoints = 0;
  _hasVideoTrack = false;
  _hasAudioTrack = false;
  _hasSentInitialVideoKeyframeRequest = false;

  constructor() {
    console.log('xstreaming Player loaded!');
    this._resetVideoTrackState();
  }

  homeResolution?: number;

  init(homeResolution?: number) {
    this.homeResolution = homeResolution;
    const settings: any = getSettings();
    const profile = getPerformanceProfileConfig(settings.performance_profile);
    this._resetVideoTrackState();
    this._lastStat = null;
    this._iceCandidates = [];
    this._isResetting = false;
    this._ipv4OnlyIce =
      typeof settings.ipv4_only_ice === 'boolean'
        ? settings.ipv4_only_ice
        : profile.ipv4OnlyIce;
    this._inputSmartDispatch =
      typeof settings.input_smart_dispatch === 'boolean'
        ? settings.input_smart_dispatch
        : profile.inputSmartDispatch;
    this._inputHeartbeatMs = profile.inputHeartbeatMs;

    const iceServers: any[] = [...this._webrtcConfiguration.iceServers];

    // Use custom STUN/TURN server
    if (
      settings.server_url &&
      settings.server_username &&
      settings.server_credential
    ) {
      iceServers.push({
        urls: settings.server_url,
        username: settings.server_username,
        credential: settings.server_credential,
      });
    } else if (settings.use_inner_turn_server) {
      // Use inner TURN server
      const innerServer = getServerData();
      if (
        innerServer &&
        innerServer.url &&
        innerServer.username &&
        innerServer.credential
      ) {
        iceServers.push({
          urls: innerServer.url,
          username: innerServer.username,
          credential: innerServer.credential,
        });
      }
    }

    const rtcConfig: any = {
      iceServers,
      bundlePolicy: 'max-bundle',
      rtcpMuxPolicy: 'require',
      iceCandidatePoolSize: profile.iceCandidatePoolSize,
    };

    this._webrtcClient = new RTCPeerConnection(rtcConfig);

    this._openDataChannels();

    this._inputDriver = new GamepadDriver();
    this._inputDriver.setApplication(this);

    this._gatherIce();

    // @ts-ignore
    this._webrtcClient.ontrack = (event: any) => {
      const kind = event?.track?.kind;
      if (kind === 'video') {
        this._hasVideoTrack = true;
      } else if (kind === 'audio') {
        this._hasAudioTrack = true;
      }

      if (
        this._hasVideoTrack &&
        this._hasAudioTrack &&
        !this._hasSentInitialVideoKeyframeRequest
      ) {
        this._hasSentInitialVideoKeyframeRequest = true;
        this.requestVideoKeyframe(false);
      }

      this._trackHandler && this._trackHandler(event);
    };

    // @ts-ignore
    this._webrtcClient.onaddstream = (event: any) => {
      this._trackAddHandler && this._trackAddHandler(event);
    };

    this._webrtcClient.addTransceiver('video', {
      direction: 'recvonly',
    });

    this._webrtcClient.addTransceiver('audio', {
      direction: 'sendrecv',
    });

    this._webrtcClient.addEventListener('connectionstatechange', _ => {
      console.log(
        'connectionstatechange:',
        this._webrtcClient?.connectionState,
      );
      this._connectedHandler &&
        this._connectedHandler(this._webrtcClient?.connectionState);
    });
  }

  createOffer() {
    return new Promise((resolve, reject) => {
      if (this._webrtcClient === undefined) {
        reject('webRTC client not started yet. Run .init() first.');
        return;
      }
      this._webrtcClient
        .createOffer({
          mandatory: {
            OfferToReceiveAudio: true,
            OfferToReceiveVideo: true,
          },
        })
        .then(offer => {
          const settings: any = getSettings();
          const profile = getPerformanceProfileConfig(settings.performance_profile);
          const stereoAudioEnabled =
            settings.enable_stereo_audio === true ||
            settings.enable_stereo_audio === 'true';

          let maxVideoBitrateKbps: number | undefined;
          if (settings.xcloud_bitrate_mode === 'custom' && settings.xcloud_bitrate > 0) {
            maxVideoBitrateKbps = settings.xcloud_bitrate * 1000;
          } else if (settings.xhome_bitrate_mode === 'custom' && settings.xhome_bitrate > 0) {
            maxVideoBitrateKbps = settings.xhome_bitrate * 1000;
          }

          offer.sdp = optimizeSdpOffer(offer.sdp, {
            codec: settings.codec,
            maxVideoBitrateKbps,
            enableStereoAudio: stereoAudioEnabled,
            opusFec: typeof settings.opus_fec === 'boolean' ? settings.opus_fec : profile.opusFec,
            opusDtx: typeof settings.opus_dtx === 'boolean' ? settings.opus_dtx : profile.opusDtx,
            opusMaxBitrateBps: profile.opusMaxBitrateBps,
          });

          this._webrtcClient
            ?.setLocalDescription(offer)
            .then(() => {
              resolve(offer);
            })
            .catch(reject);
        })
        .catch(reject);
    });
  }

  setLocalDescription(offer: any) {
    return new Promise((resolve, reject) => {
      this._webrtcClient
        ?.setLocalDescription(offer)
        .then(() => {
          resolve(offer);
        })
        .catch(e => {
          console.log('setLocalDescription error:', e);
          reject(e);
        });
    });
  }

  setRemoteOffer(sdpdata: string): Promise<void> {
    return new Promise((resolve, reject) => {
      const offerDescription = new RTCSessionDescription({
        type: 'answer',
        sdp: sdpdata,
      });
      this._webrtcClient
        ?.setRemoteDescription(offerDescription)
        .then(() => {
          resolve();
        })
        .catch(reject);
    });
  }

  restartIce() {
    try {
      if (this._webrtcClient && typeof (this._webrtcClient as any).restartIce === 'function') {
        (this._webrtcClient as any).restartIce();
        return true;
      }
    } catch (e) {
      console.warn('restartIce error:', e);
    }
    return false;
  }

  getIceCandidates() {
    return this._iceCandidates;
  }

  setIceCandidates(iceDetails: any) {
    if (!iceDetails) {
      return;
    }
    for (const candidate in iceDetails) {
      const item = iceDetails[candidate];
      if (!item || !shouldAcceptIceCandidate(item.candidate, this._ipv4OnlyIce)) {
        continue;
      }

      try {
        this._webrtcClient?.addIceCandidate({
          candidate: item.candidate,
          sdpMid: item.sdpMid,
          sdpMLineIndex: parseFloat(item.sdpMLineIndex),
        });
      } catch (e) {
        console.warn('addIceCandidate error:', e);
      }
    }
  }

  close() {
    if (!this._isResetting) {
      this._isResetting = true;
      try {
        if (this._webrtcClient) {
          // @ts-ignore
          this._webrtcClient.ontrack = null;
          // @ts-ignore
          this._webrtcClient.onaddstream = null;
          this._webrtcClient.close();
        }
      } catch (e) {
        console.warn('close peer error:', e);
      }
      this._resetVideoTrackState();
      this._lastStat = null;
      this._iceCandidates = [];

      for (const name in this._webrtcChannelProcessors) {
        try {
          this._webrtcChannelProcessors[name].destroy();
        } catch (e) {}
      }

      this._webrtcChannelProcessors = {};
      this._webrtcDataChannels = {};

      if (this._inputDriver && typeof this._inputDriver.stop === 'function') {
        this._inputDriver.stop();
      }
    }
  }

  _resetVideoTrackState() {
    this._hasVideoTrack = false;
    this._hasAudioTrack = false;
    this._hasSentInitialVideoKeyframeRequest = false;
  }

  requestVideoKeyframe(ifrRequested = false) {
    const controlChannel = this.getChannelProcessor('control');
    if (!controlChannel) {
      return;
    }

    if (typeof controlChannel.sendVideoKeyframeRequested === 'function') {
      controlChannel.sendVideoKeyframeRequested(ifrRequested);
    }
  }

  _trackHandler: any;
  setTrackHandler(listener: any) {
    this._trackHandler = listener;
  }

  _trackAddHandler: any;
  setTrackAddHandler(listener: any) {
    this._trackAddHandler = listener;
  }

  _connectedHandler: any;
  setConnectedHandler(listener: any) {
    this._connectedHandler = listener;
  }

  _sdpHandler: any;
  sdpNegotiationChat() {
    this.createOffer().then(offer => {
      this._sdpHandler(this, offer);
    });
  }

  setSdpHandler(listener: any) {
    this._sdpHandler = listener;
  }

  setCoop() {
    this._coop = true;
  }

  _gatherIce() {
    console.log('_gatherIce _webrtcClient:', this._webrtcClient);
    this._webrtcClient?.addEventListener('icecandidate', event => {
      if (event.candidate) {
        const candStr = (event.candidate as any)?.candidate || '';
        if (!shouldAcceptIceCandidate(candStr, this._ipv4OnlyIce)) {
          return;
        }
        console.log('xstreaming - ICE candidate found:', event.candidate);
        this._iceCandidates.push(event.candidate);
      }
    });
  }

  _openDataChannels() {
    for (const channel in this._webrtcDataChannelsConfig) {
      this._openDataChannel(channel, this._webrtcDataChannelsConfig[channel]);
    }
  }

  _openDataChannel(name: string, config: any) {
    console.log(
      'xCloudPlayer Library.ts - Creating data channel:',
      name,
      config,
    );

    this._webrtcDataChannels[name] = this._webrtcClient?.createDataChannel(
      name,
      config,
    );

    switch (name) {
      case 'input':
        this._webrtcChannelProcessors[name] = new InputChannel('input', this);
        break;
      case 'control':
        this._webrtcChannelProcessors[name] = new ControlChannel(
          'control',
          this,
        );
        break;
      case 'chat':
        this._webrtcChannelProcessors[name] = new ChatChannel('chat', this);
        break;
      case 'message':
        this._webrtcChannelProcessors[name] = new MessageChannel(
          'message',
          this,
        );
        break;
    }

    // Setup channel processors
    this._webrtcDataChannels[name].addEventListener('open', (event: any) => {
      // const message = event.data;
      if (
        this._webrtcChannelProcessors[name] !== undefined &&
        this._webrtcChannelProcessors[name].onOpen !== undefined
      ) {
        this._webrtcChannelProcessors[name].onOpen(event);
      } else {
        console.log(
          'xCloudPlayer Library.ts - [' + name + '] Got open channel:',
          event,
        );
      }
    });

    this._webrtcDataChannels[name].addEventListener('message', (event: any) => {
      // const message = new Uint8Array(event.data);
      if (
        this._webrtcChannelProcessors[name] !== undefined &&
        this._webrtcChannelProcessors[name].onMessage !== undefined
      ) {
        this._webrtcChannelProcessors[name].onMessage(event);
      } else {
        console.log(
          'xCloudPlayer Library.ts - [' + name + '] Received channel message:',
          event,
        );
      }
    });

    this._webrtcDataChannels[name].addEventListener('closing', (event: any) => {
      // const message = event.data;
      if (
        this._webrtcChannelProcessors[name] !== undefined &&
        this._webrtcChannelProcessors[name].onClosing !== undefined
      ) {
        this._webrtcChannelProcessors[name].onClosing(event);
      } else {
        console.log(
          'xCloudPlayer Library.ts - [' + name + '] Got closing channel:',
          event,
        );
      }
    });

    this._webrtcDataChannels[name].addEventListener('close', (event: any) => {
      // const message = event.data;
      if (
        this._webrtcChannelProcessors[name] !== undefined &&
        this._webrtcChannelProcessors[name].onClose !== undefined
      ) {
        this._webrtcChannelProcessors[name].onClose(event);
      } else {
        console.log(
          'xCloudPlayer Library.ts - [' + name + '] Got close channel:',
          event,
        );
      }
    });

    this._webrtcDataChannels[name].addEventListener('error', (event: any) => {
      // const message = event.data;
      if (
        this._webrtcChannelProcessors[name] !== undefined &&
        this._webrtcChannelProcessors[name].onError !== undefined
      ) {
        this._webrtcChannelProcessors[name].onError(event);
      } else {
        console.log(
          'xCloudPlayer Library.ts - [' + name + '] Got error channel:',
          event,
        );
      }
    });

    // Check if we have a video connection
    if (name === 'input') {
      this._webrtcChannelProcessors[name].addEventListener(
        'state',
        (event: any) => {
          this._webrtcStates.streamConnection = event.state;
          console.log(
            'xCloudPlayer Library.ts - [' +
              name +
              '] Channel state changed to:',
            event,
          );

          // Connected?
        },
      );
    }
  }

  getChannel(name: string) {
    return this._webrtcDataChannels[name];
  }

  getDataChannel(name: string) {
    return this._webrtcDataChannels[name];
  }

  getChannelProcessor(name: string) {
    return this._webrtcChannelProcessors[name];
  }

  setGamepadState(gpState: any) {
    this._gpState = gpState;
  }

  getStreamState() {
    return new Promise(resove => {
      const performances: any = {
        resolution: '',
        rtt: '-1 (-1%)',
        jit: '-1',
        fps: 0,
        pl: '-1 (-1%)',
        fl: '-1 (-1%)',
        br: '',
        decode: '',
        bytesReceived: 0,
        bytesSent: 0,
      };
      if (this._webrtcClient) {
        this._webrtcClient
          .getStats()
          .then(stats => {
            let totalInboundBytes = 0;
            let candidateBytesReceived = 0;
            let candidateBytesSent = 0;

            stats.forEach((stat: any) => {
              if (stat.type === 'inbound-rtp') {
                if (typeof stat.bytesReceived === 'number') {
                  totalInboundBytes += stat.bytesReceived;
                }

                if (stat.kind === 'video' || stat.mediaType === 'video') {
                  if (stat.frameWidth && stat.frameHeight) {
                    performances.resolution = `${stat.frameWidth} X ${stat.frameHeight}`;
                  }

                  // FPS
                  performances.fps = stat.framesPerSecond || 0;

                  // Frames Dropped
                  const framesDropped = stat.framesDropped;
                  if (framesDropped !== undefined) {
                    const framesReceived = stat.framesReceived;
                    const framesDroppedPercentage = (
                      (framesDropped * 100) /
                      (framesDropped + framesReceived || 1)
                    ).toFixed(2);
                    performances.fl = `${framesDropped} (${framesDroppedPercentage}%)`;
                  } else {
                    performances.fl = '-1 (-1%)';
                  }

                  // Packets Lost
                  const packetsLost = stat.packetsLost;
                  if (packetsLost !== undefined) {
                    const packetsReceived = stat.packetsReceived;
                    const packetsLostPercentage = (
                      (packetsLost * 100) /
                      (packetsLost + packetsReceived || 1)
                    ).toFixed(2);
                    performances.pl = `${packetsLost} (${packetsLostPercentage}%)`;
                  } else {
                    performances.pl = '-1 (-1%)';
                  }

                  if (this._lastStat) {
                    try {
                      const lastStat = this._lastStat;
                      // Bitrate
                      const timeDiff = stat.timestamp - lastStat.timestamp;
                      if (timeDiff > 0) {
                        const bitrate =
                          (8 * (stat.bytesReceived - lastStat.bytesReceived)) /
                          timeDiff /
                          1000;
                        performances.br = `${Math.max(0, bitrate).toFixed(1)} Mbps`;
                      } else {
                        performances.br = '--';
                      }

                      // Jitter buffer delay
                      const bufferDelayDiff =
                        (stat as any).jitterBufferDelay! -
                        lastStat.jitterBufferDelay!;
                      const emittedCountDiff =
                        (stat as any).jitterBufferEmittedCount! -
                        lastStat.jitterBufferEmittedCount!;
                      if (emittedCountDiff > 0 && Number.isFinite(bufferDelayDiff)) {
                        performances.jit = `${Math.max(0, Math.round(
                          (bufferDelayDiff / emittedCountDiff) * 1000,
                        ))}ms`;
                      } else {
                        performances.jit = '--';
                      }

                      // Honest raw average decode time (no artificial subtraction hacks)
                      const totalDecodeTimeDiff =
                        stat.totalDecodeTime - lastStat.totalDecodeTime;
                      const framesDecodedDiff =
                        stat.framesDecoded - lastStat.framesDecoded;
                      if (framesDecodedDiff > 0 && Number.isFinite(totalDecodeTimeDiff)) {
                        const currentDecodeTime = Math.max(
                          0,
                          (totalDecodeTimeDiff / framesDecodedDiff) * 1000,
                        );
                        performances.decode = `${currentDecodeTime.toFixed(2)}ms`;
                      } else {
                        performances.decode = '--';
                      }
                    } catch (e) {
                      console.log('err:', e);
                    }
                  }
                  this._lastStat = stat;
                }
              } else if (
                (stat.type === 'candidate-pair' &&
                  (stat.selected || stat.nominated || stat.state === 'succeeded')) ||
                stat.type === 'transport'
              ) {
                if (
                  stat.type === 'candidate-pair' &&
                  stat.state === 'succeeded'
                ) {
                  // Round Trip Time
                  const roundTripTime =
                    typeof stat.currentRoundTripTime === 'number'
                      ? Math.round(stat.currentRoundTripTime * 1000)
                      : '???';
                  performances.rtt = `${roundTripTime}ms`;

                  const localCand = stat.localCandidateId
                    ? stats.get?.(stat.localCandidateId)
                    : null;
                  const remoteCand = stat.remoteCandidateId
                    ? stats.get?.(stat.remoteCandidateId)
                    : null;
                  if (localCand || remoteCand) {
                    const isRelay =
                      localCand?.candidateType === 'relay' ||
                      remoteCand?.candidateType === 'relay';
                    const proto = (
                      localCand?.protocol ||
                      remoteCand?.protocol ||
                      ''
                    ).toUpperCase();
                    (performances as any).transport = isRelay
                      ? 'RELAY'
                      : proto || 'UDP';
                  }
                }

                if (
                  typeof stat.bytesReceived === 'number' &&
                  stat.bytesReceived > candidateBytesReceived
                ) {
                  candidateBytesReceived = stat.bytesReceived;
                }
                if (
                  typeof stat.bytesSent === 'number' &&
                  stat.bytesSent > candidateBytesSent
                ) {
                  candidateBytesSent = stat.bytesSent;
                }
              }
            });

            performances.bytesReceived =
              candidateBytesReceived > 0
                ? candidateBytesReceived
                : totalInboundBytes;
            performances.bytesSent = candidateBytesSent;

            resove(performances);
          })
          .catch(error => {
            console.log('getStreamState getStats error:', error);
            resove(performances);
          });
      } else {
        resove(performances);
      }
    });
  }

  getVideoFrameStats() {
    const result = {
      statsAvailable: false,
      framesReceived: 0,
      framesDecoded: 0,
      frameWidth: 0,
      frameHeight: 0,
    };

    if (!this._webrtcClient) {
      return Promise.resolve(result);
    }

    return this._webrtcClient
      .getStats()
      .then(stats => {
        stats.forEach((stat: any) => {
          if (
            stat.type !== 'inbound-rtp' ||
            (stat.kind !== 'video' && stat.mediaType !== 'video')
          ) {
            return;
          }

          if (typeof stat.framesReceived === 'number') {
            result.framesReceived += stat.framesReceived;
          }
          if (typeof stat.framesDecoded === 'number') {
            result.framesDecoded += stat.framesDecoded;
          }
          if (
            typeof stat.frameWidth === 'number' &&
            stat.frameWidth > result.frameWidth
          ) {
            result.frameWidth = stat.frameWidth;
          }
          if (
            typeof stat.frameHeight === 'number' &&
            stat.frameHeight > result.frameHeight
          ) {
            result.frameHeight = stat.frameHeight;
          }
        });
        result.statsAvailable = true;
        return result;
      })
      .catch(error => {
        console.log('getVideoFrameStats getStats error:', error);
        return result;
      });
  }

  setPollRate(value: number) {
    this._polling_rate = value || 62.5;
  }

  setMaxTouchPoints(value: number) {
    const next = Math.max(0, Math.min(255, Math.floor(Number(value) || 0)));
    this._maxTouchPoints = next;
  }

  getMaxTouchPoints() {
    return this._maxTouchPoints;
  }

  _rumbleHandler: any;
  setRumbleHandler(listener: any) {
    this._rumbleHandler = listener;
  }

  _systemUiHandler: any;
  setSystemUiHandler(listener: any) {
    this._systemUiHandler = listener;
  }

  getSystemUiHandler() {
    return this._systemUiHandler;
  }

  _messageHandler: any;
  setMessageHandler(listener: any) {
    this._messageHandler = listener;
  }

  getMessageHandler() {
    return this._messageHandler;
  }

  _supportedSystemUis: Array<number> | undefined;
  setSupportedSystemUis(systemUis: Array<number>) {
    if (!Array.isArray(systemUis)) {
      this._supportedSystemUis = undefined;
      return;
    }

    this._supportedSystemUis = [...systemUis];
  }

  getSupportedSystemUis() {
    if (Array.isArray(this._supportedSystemUis)) {
      return this._supportedSystemUis;
    }

    return DEFAULT_SUPPORTED_SYSTEM_UIS;
  }

  forceStereoAudio(sdp: string): string {
    const parsedSDP = sdpTransform.parse(sdp);
    const audioMedia = parsedSDP.media.find((m: any) => m.type === 'audio');
    if (!audioMedia) {
      throw Error('no audio media in SDP');
    }
    const opusCodec = audioMedia.rtp.find((c: any) => c.codec === 'opus');
    if (!opusCodec) {
      throw Error('no opus codec in SDP');
    }
    const opusFMTP = audioMedia.fmtp.find(
      (c: any) => c.payload === opusCodec.payload,
    );
    if (!opusFMTP) {
      throw Error('no opus fmtp in SDP');
    }
    const opusParams = sdpTransform.parseParams(opusFMTP.config);
    opusParams.stereo = 1;
    opusParams.minptime = 10;
    opusParams.useinbandfec = 1;
    const newParams = Object.entries(opusParams)
      .map(([k, v]) => `${k}=${v}`)
      .join(';');
    opusFMTP.config = newParams;
    return sdpTransform.write(parsedSDP);
  }
}

export default webRTCClient;
