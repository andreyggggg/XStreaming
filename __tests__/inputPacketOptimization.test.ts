import InputPacket from '../src/webrtc/Packet';

describe('InputPacket zero-allocation conversion parity', () => {
  it('matches Int16Array and Uint16Array conversions bit-for-bit', () => {
    const packet = new InputPacket(1);
    const axisValues = [-1.5, -1, -0.75, -0.001, 0, 0.001, 0.5, 1, 1.5];
    for (const v of axisValues) {
      const clamped = Math.max(-32767, Math.min(32767, v * 32767));
      const expected = new Int16Array([clamped])[0];
      expect(packet._normalizeAxisValue(v)).toBe(expected);
    }

    const triggerValues = [-0.5, 0, 0.25, 0.5, 1, 1.5];
    for (const v of triggerValues) {
      const clamped = v <= 0 ? 0 : Math.min(65535, 65535 * v);
      const expected = new Uint16Array([clamped])[0];
      expect(packet._normalizeTriggerValue(v)).toBe(expected);
    }

    expect(packet._normalizeAxisValue(NaN)).toBe(0);
    expect(packet._normalizeTriggerValue(NaN)).toBe(0);
  });

  it('serializes a valid gamepad input packet buffer', () => {
    const packet = new InputPacket(42);
    packet.setData(
      [],
      [
        {
          GamepadIndex: 0,
          Nexus: 0,
          Menu: 0,
          View: 0,
          A: 1,
          B: 0,
          X: 0,
          Y: 0,
          DPadUp: 0,
          DPadDown: 0,
          DPadLeft: 0,
          DPadRight: 0,
          LeftShoulder: 0,
          RightShoulder: 0,
          LeftThumb: 0,
          RightThumb: 0,
          LeftThumbXAxis: 0.5,
          LeftThumbYAxis: -0.5,
          RightThumbXAxis: 0,
          RightThumbYAxis: 0,
          LeftTrigger: 0.8,
          RightTrigger: 0,
        },
      ],
      [],
      1920,
      1080,
    );
    const view = packet.toBuffer();
    expect(view.byteLength).toBeGreaterThan(14);
    expect(view.getUint32(2, true)).toBe(42);
  });
});
