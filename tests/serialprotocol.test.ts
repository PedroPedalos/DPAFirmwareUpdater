import {
  ProtocolCommand,
  ParsedPacket,
  parseProtocolLine,
  buildProtocolPacket
} from '../scr/serialprotocol';

describe('serialprotocol', () => {
  // Simple FCS calculator for tests (EXOR of char codes)
  function calcFCS(msg: string): string {
    let intBCC = 0x00;
    for (let i = 0; i < msg.length; i++) {
      intBCC ^= msg.charCodeAt(i);
    }
    return intBCC.toString(16).toUpperCase().padStart(2, '0');
  }

  it('parses a valid RP request packet', () => {
    const line = '@00RP42*';
    const parsed = parseProtocolLine(line);
    expect(parsed).not.toBeNull();
    expect(parsed!.start).toBe('@');
    expect(parsed!.address).toBe('00');
    expect(parsed!.command).toBe('RP');
    expect(parsed!.data).toBe('');
    expect(parsed!.bcd).toBe('42');
    expect(parsed!.end).toBe('*');
    expect(parsed!.errorCode).toBe('42');
  });

  it('parses a valid RP reply with error code and payload', () => {
    // Example from spec: @00RP00FW1.0.10 25/06/2025 NEPTUNE BOOTLOADER L4 68*
    const payload = 'FW1.0.10 25/06/2025 NEPTUNE BOOTLOADER L4 ';
    const line = `@00RP00${payload}68*`;
    const parsed = parseProtocolLine(line);
    expect(parsed).not.toBeNull();
    expect(parsed!.start).toBe('@');
    expect(parsed!.address).toBe('00');
    expect(parsed!.command).toBe('RP');
    expect(parsed!.errorCode).toBe('00');
    expect(parsed!.payload).toBe(payload);
    expect(parsed!.bcd).toBe('68');
    expect(parsed!.end).toBe('*');
  });

  it('parses a standard reply with error code only', () => {
    // Example: @00TH005C*
    const line = '@00TH005C*';
    const parsed = parseProtocolLine(line);
    expect(parsed).not.toBeNull();
    expect(parsed!.start).toBe('@');
    expect(parsed!.address).toBe('00');
    expect(parsed!.command).toBe('TH');
    expect(parsed!.errorCode).toBe('00');
    expect(parsed!.payload).toBeUndefined();
    expect(parsed!.bcd).toBe('5C');
    expect(parsed!.end).toBe('*');
  });

  it('returns null for invalid command', () => {
    const line = '@00XX42*';
    const parsed = parseProtocolLine(line);
    expect(parsed).toBeNull();
  });

  it('builds a valid RP packet', () => {
    const packet = buildProtocolPacket('00', 'RP', '', calcFCS);
    expect(packet).toBe('@00RP42*');
  });

  it('parses a packet with data', () => {
    const line = '@00UD1234AB*';
    const parsed = parseProtocolLine(line);
    expect(parsed).not.toBeNull();
    expect(parsed!.command).toBe('UD');
    expect(parsed!.data).toBe('1234');
    expect(parsed!.bcd).toBe('AB');
    expect(parsed!.errorCode).toBeUndefined();
  });

  it('builds a UD packet with data', () => {
    const packet = buildProtocolPacket('00', 'UD', '1234', calcFCS);
    const expectedFCS = calcFCS('@00UD1234');
    expect(packet).toBe(`@00UD1234${expectedFCS}*`);
  });

  it('returns null for malformed packet', () => {
    expect(parseProtocolLine('')).toBeNull();
    expect(parseProtocolLine('00RP42*')).toBeNull();
    expect(parseProtocolLine('@00RP42')).toBeNull();
  });
});
