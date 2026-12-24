import webRTCClient from '..';
import Driver from './Driver';

export default class GamepadDriver implements Driver {
  _application: webRTCClient | null = null;

  _shadowGamepad: any = {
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

  _isVirtualButtonPressing = false;

  _timer: any = null;
  _stopped = false;
  _lastStateSignatures: string[] = [];
  _lastEmitTime = 0;

  setApplication(application: webRTCClient) {
    this._application = application;
  }

  start() {
    this._stopped = false;
  }

  stop() {
    this._stopped = true;
    if (this._timer) {
      clearTimeout(this._timer);
      this._timer = null;
    }
    this._lastStateSignatures = [];
  }

  _computeStateSignature(state: any): string {
    if (!state) {
      return '';
    }
    return (
      `${state.GamepadIndex ?? 0}|${state.A ?? 0}${state.B ?? 0}${state.X ?? 0}${state.Y ?? 0}` +
      `${state.LeftShoulder ?? 0}${state.RightShoulder ?? 0}${state.View ?? 0}${state.Menu ?? 0}` +
      `${state.LeftThumb ?? 0}${state.RightThumb ?? 0}${state.DPadUp ?? 0}${state.DPadDown ?? 0}` +
      `${state.DPadLeft ?? 0}${state.DPadRight ?? 0}${state.Nexus ?? 0}|` +
      `${Math.round((state.LeftTrigger ?? 0) * 255)},${Math.round((state.RightTrigger ?? 0) * 255)}|` +
      `${Math.round((state.LeftThumbXAxis ?? 0) * 1000)},${Math.round((state.LeftThumbYAxis ?? 0) * 1000)},` +
      `${Math.round((state.RightThumbXAxis ?? 0) * 1000)},${Math.round((state.RightThumbYAxis ?? 0) * 1000)}`
    );
  }

  _flushImmediateIfSupported() {
    const inputChannel = this._application?.getChannelProcessor('input');
    if (inputChannel && typeof inputChannel.flushNow === 'function') {
      inputChannel.flushNow();
    }
  }

  pressButtonStart(button: string) {
    this._isVirtualButtonPressing = true;

    this._shadowGamepad[button] = 1;
    this._application
      ?.getChannelProcessor('input')
      .queueGamepadState({...this._shadowGamepad});
    this._flushImmediateIfSupported();
  }

  pressButtonEnd(button: string) {
    this._shadowGamepad[button] = 0;
    this._application
      ?.getChannelProcessor('input')
      .queueGamepadState({...this._shadowGamepad});
    this._flushImmediateIfSupported();
    this._isVirtualButtonPressing = false;
  }

  // left stick move
  moveLeftStick(x: number, y: number) {
    if (x !== 0 || y !== 0) {
      this._isVirtualButtonPressing = true;
    } else {
      this._isVirtualButtonPressing = false;
    }
    this._shadowGamepad.LeftThumbXAxis = x;
    this._shadowGamepad.LeftThumbYAxis = -y;
    this._application
      ?.getChannelProcessor('input')
      .queueGamepadState({...this._shadowGamepad});
    this._flushImmediateIfSupported();
  }

  // right stick move
  moveRightStick(x: number, y: number) {
    if (x !== 0 || y !== 0) {
      this._isVirtualButtonPressing = true;
    } else {
      this._isVirtualButtonPressing = false;
    }
    this._shadowGamepad.RightThumbXAxis = x;
    this._shadowGamepad.RightThumbYAxis = -y;
    this._application
      ?.getChannelProcessor('input')
      .queueGamepadState({...this._shadowGamepad});
    this._flushImmediateIfSupported();
  }

  // Smart dirty-immediate + heartbeat loop reduces ordered DataChannel HoL congestion
  run() {
    if (this._stopped) {
      return;
    }
    const currentGpState = this._application?._gpState;
    const gpStates = Array.isArray(currentGpState)
      ? currentGpState.filter(state => state !== null && state !== undefined)
      : currentGpState
      ? [currentGpState]
      : [];

    if (!this._isVirtualButtonPressing && gpStates.length > 0) {
      const smartDispatch = (this._application as any)?._inputSmartDispatch !== false;
      const heartbeatMs = (this._application as any)?._inputHeartbeatMs || 200;
      const now = Date.now();

      let changed = !smartDispatch || gpStates.length !== this._lastStateSignatures.length;
      const nextSignatures: string[] = [];
      for (let i = 0; i < gpStates.length; i++) {
        const sig = this._computeStateSignature(gpStates[i]);
        nextSignatures.push(sig);
        if (!changed && sig !== this._lastStateSignatures[i]) {
          changed = true;
        }
      }

      const heartbeatDue = now - this._lastEmitTime >= heartbeatMs;
      if (changed || heartbeatDue) {
        this._lastStateSignatures = nextSignatures;
        this._lastEmitTime = now;
        const clonedStates = gpStates.map(state => ({...state}));
        this._application
          ?.getChannelProcessor('input')
          .queueGamepadStates(clonedStates);
        if (changed && smartDispatch) {
          this._flushImmediateIfSupported();
        }
      }
    }

    const pollRate = this._application?._polling_rate || 62.5;
    this._timer = setTimeout(() => {
      this.run();
    }, Math.max(4, Math.round(1000 / pollRate)));
  }
}
