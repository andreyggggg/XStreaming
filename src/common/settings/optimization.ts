import i18next from '../../i18n';

const {t} = i18next;

const optimization = [
  {
    name: 'auto_network_profile',
    type: 'radio',
    title: t('AutoNetworkProfileTitle'),
    description: t('AutoNetworkProfileDesc'),
    data: [
      {value: true, text: t('Enable')},
      {value: false, text: t('Disable')},
    ],
  },
  {
    name: 'performance_profile',
    type: 'radio',
    title: t('PerformanceProfileTitle'),
    description: t('PerformanceProfileDesc'),
    data: [
      {value: 'ultra_low_latency', text: t('profile_ultra_low_latency')},
      {value: 'adaptive', text: t('profile_adaptive')},
      {value: 'max_stability', text: t('profile_max_stability')},
      {value: 'diagnostic', text: t('profile_diagnostic')},
    ],
  },
  {
    name: 'decoder_mode',
    type: 'radio',
    title: t('DecoderModeTitle'),
    description: t('DecoderModeDesc'),
    data: [
      {value: 'ultra_low_latency', text: t('DecoderModeUltra')},
      {value: 'low_latency', text: t('DecoderModeLowLatency')},
      {value: 'standard', text: t('DecoderModeStandard')},
    ],
  },
  {
    name: 'ipv4_only_ice',
    type: 'radio',
    title: t('Ipv4OnlyIceTitle'),
    description: t('Ipv4OnlyIceDesc'),
    data: [
      {value: true, text: t('Enable')},
      {value: false, text: t('Disable')},
    ],
  },
  {
    name: 'input_smart_dispatch',
    type: 'radio',
    title: t('InputSmartDispatchTitle'),
    description: t('InputSmartDispatchDesc'),
    data: [
      {value: true, text: t('Enable')},
      {value: false, text: t('Disable')},
    ],
  },
  {
    name: 'opus_fec',
    type: 'radio',
    title: t('OpusFecTitle'),
    description: t('OpusFecDesc'),
    data: [
      {value: true, text: t('Enable')},
      {value: false, text: t('Disable')},
    ],
  },
  {
    name: 'opus_dtx',
    type: 'radio',
    title: t('OpusDtxTitle'),
    description: t('OpusDtxDesc'),
    data: [
      {value: false, text: t('Disable')},
      {value: true, text: t('Enable')},
    ],
  },
  {
    name: 'webview_jitter_target_ms',
    type: 'radio',
    title: t('WebViewJitterTitle'),
    description: t('WebViewJitterDesc'),
    data: [
      {value: 12, text: '12 ms (Ultra-Low Latency)'},
      {value: 24, text: '24 ms (Adaptive)'},
      {value: 36, text: '36 ms (Balanced)'},
      {value: 48, text: '48 ms (Max Stability)'},
    ],
  },
];

export default optimization;
