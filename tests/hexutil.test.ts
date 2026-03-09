import {
  getValueDecimal,
  byteToHexString,
  wordToHexString,
  dwordToHexString,
  hexToByte,
  hexToWord,
  hexToDWord,
} from '../scr/hexutil';

describe('getValueDecimal', () => {
  it('parses a simple value after =', () => {
    expect(getValueDecimal('Value=123')).toBe(123);
  });

  it('trims whitespace around the value', () => {
    expect(getValueDecimal('X=  42  ')).toBe(42);
  });

  it('supports negative values', () => {
    expect(getValueDecimal('offset=-10')).toBe(-10);
  });

  it("throws when '=' is missing", () => {
    expect(() => getValueDecimal('no equals here')).toThrow(/does not contain '='/);
  });

  it('throws when value is not a valid integer', () => {
    expect(() => getValueDecimal('bad=abc')).toThrow(/invalid decimal value/);
  });
});

describe('byteToHexString and hexToByte', () => {
  const cases = [
    { value: 0x00, hex: '00' },
    { value: 0x01, hex: '01' },
    { value: 0x0f, hex: '0F' },
    { value: 0x10, hex: '10' },
    { value: 0xff, hex: 'FF' },
  ];

  it('converts bytes to 2-digit uppercase hex', () => {
    for (const { value, hex } of cases) {
      expect(byteToHexString(value)).toBe(hex);
    }
  });

  it('round-trips between byte and hex', () => {
    for (const { value } of cases) {
      const hex = byteToHexString(value);
      expect(hexToByte(hex)).toBe(value);
    }
  });

  it('accepts lowercase and whitespace in hexToByte', () => {
    expect(hexToByte('  ff  ')).toBe(0xff);
    expect(hexToByte('0f')).toBe(0x0f);
  });

  it('throws on out-of-range byte values', () => {
    expect(() => byteToHexString(-1)).toThrow(/out of range/);
    expect(() => byteToHexString(256)).toThrow(/out of range/);
  });

  it('throws on non-integer byte values', () => {
    expect(() => byteToHexString(1.5)).toThrow(/must be an integer/);
  });

  it('throws on invalid hex strings', () => {
    expect(() => hexToByte('GG')).toThrow(/invalid hexadecimal value/);
    expect(() => hexToByte('')).toThrow(/hex string is empty/);
  });

  it('throws on out-of-range hex values for hexToByte', () => {
    expect(() => hexToByte('100')).toThrow(/out of range/);
  });
});

describe('wordToHexString and hexToWord', () => {
  const cases = [
    { value: 0x0000, hex: '0000' },
    { value: 0x0001, hex: '0001' },
    { value: 0x1234, hex: '1234' },
    { value: 0xffff, hex: 'FFFF' },
  ];

  it('converts words to 4-digit uppercase hex', () => {
    for (const { value, hex } of cases) {
      expect(wordToHexString(value)).toBe(hex);
    }
  });

  it('round-trips between word and hex', () => {
    for (const { value } of cases) {
      const hex = wordToHexString(value);
      expect(hexToWord(hex)).toBe(value);
    }
  });

  it('throws on out-of-range word values', () => {
    expect(() => wordToHexString(-1)).toThrow(/out of range/);
    expect(() => wordToHexString(0x1_0000)).toThrow(/out of range/);
  });

  it('throws on non-integer word values', () => {
    expect(() => wordToHexString(3.14)).toThrow(/must be an integer/);
  });

  it('throws on invalid or empty hex strings', () => {
    expect(() => hexToWord('ZZZZ')).toThrow(/invalid hexadecimal value/);
    expect(() => hexToWord('   ')).toThrow(/hex string is empty/);
  });

  it('throws on out-of-range hex values for hexToWord', () => {
    expect(() => hexToWord('10000')).toThrow(/out of range/);
  });
});

describe('dwordToHexString and hexToDWord', () => {
  const cases = [
    { value: 0x0000_0000, hex: '00000000' },
    { value: 0x0000_0001, hex: '00000001' },
    { value: 0x1234_5678, hex: '12345678' },
    { value: 0xffff_ffff, hex: 'FFFFFFFF' },
  ];

  it('converts dwords to 8-digit uppercase hex', () => {
    for (const { value, hex } of cases) {
      expect(dwordToHexString(value)).toBe(hex);
    }
  });

  it('round-trips between dword and hex', () => {
    for (const { value } of cases) {
      const hex = dwordToHexString(value);
      expect(hexToDWord(hex)).toBe(value >>> 0);
    }
  });

  it('coerces to unsigned 32-bit on output', () => {
    const negative = -1; // becomes 0xFFFFFFFF as unsigned 32-bit
    expect(dwordToHexString(negative >>> 0)).toBe('FFFFFFFF');
  });

  it('parses maximum 32-bit value correctly', () => {
    expect(hexToDWord('FFFFFFFF')).toBe(0xffff_ffff);
  });

  it('throws on out-of-range dword values', () => {
    expect(() => dwordToHexString(-1)).toThrow(/out of range/);
    expect(() => dwordToHexString(0x1_0000_0000)).toThrow(/out of range/);
  });

  it('throws on non-integer dword values', () => {
    expect(() => dwordToHexString(0.1)).toThrow(/must be an integer/);
  });

  it('throws on invalid or empty hex strings', () => {
    expect(() => hexToDWord('XXXXXXXX')).toThrow(/invalid hexadecimal value/);
    expect(() => hexToDWord('')).toThrow(/hex string is empty/);
  });
});
