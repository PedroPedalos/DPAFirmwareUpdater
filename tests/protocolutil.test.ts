import { verifyProt, verifyProtocolCharger } from '../scr/protocolutil';

// Simple FCS/BCD function for testing: XOR of char codes, 2-digit uppercase hex
function calcFCS(msg: string): string {
  let intBCC = 0x00;
  for (let i = 0; i < msg.length; i++) {
    intBCC ^= msg.charCodeAt(i);
  }
  return intBCC.toString(16).toUpperCase().padStart(2, '0');
}

describe('verifyProt', () => {
  it('returns 0 for a valid message', () => {
    // Protocol expects len === 21 for valid RD
    // '@' + 2 addr + 'RD' + 14 data + 2 BCD + '*'
    const body = '@00RDabcdefghijklmn'; // 1+2+2+14=19
    const bcd = calcFCS(body);
    const msg = body + bcd + '*'; // 19+2+1=22
    // To get exactly 21, use 13 data chars: 1+2+2+13=18, 18+2+1=21
    const body21 = '@00RDabcdefghijklm'; // 18 chars
    const bcd21 = calcFCS(body21);
    const msg21 = body21 + bcd21 + '*'; // 18+2+1=21
    expect(msg21.length).toBe(21);
    expect(verifyProt(msg21, calcFCS)).toBe(0);
  });

  it('returns -1 for too short message', () => {
    expect(verifyProt('@*', calcFCS)).toBe(-1);
  });

  it('returns -1 for wrong start/end chars', () => {
    const body = '@00RDaaaallllBB';
    const bcd = calcFCS(body);
    expect(verifyProt('#00RDaaaallllBB' + bcd + '*', calcFCS)).toBe(-1);
    expect(verifyProt('@00RDaaaallllBB' + bcd + '#', calcFCS)).toBe(-1);
  });

  it('returns -2 for unknown command', () => {
    const body = '@00XZaaaallllBB';
    const bcd = calcFCS(body);
    expect(verifyProt(body + bcd + '*', calcFCS)).toBe(-2);
  });

  it('returns -3 for BCD error', () => {
    // Use a valid 21-char message but with wrong BCD
    const body = '@00RDabcdefghijklm'; // 18 chars
    const wrongBcd = '00';
    const msg = body + wrongBcd + '*'; // 18+2+1=21
    expect(msg.length).toBe(21);
    expect(verifyProt(msg, calcFCS)).toBe(-3);
  });

  it('returns -1 for RD with wrong length', () => {
    // Use a message that's too short (e.g., 20 chars)
    const body = '@00RDabcdefghijk'; // 16 chars
    const bcd = calcFCS(body);
    const msg = body + bcd + '*'; // 16+2+1=19
    expect(msg.length).toBe(19);
    expect(verifyProt(msg, calcFCS)).toBe(-1);
  });

  it('returns -1 for WD with non-multiple-of-4 data', () => {
    // WD, len1 = len - 16, len1 must be non-multiple of 4
    // Use a body of 16 chars: 16+2+1=19
    const body = '@00WDabcdefghijk'; // 16 chars
    const bcd = calcFCS(body);
    const msg = body + bcd + '*'; // 16+2+1=19
    expect(msg.length).toBe(19);
    expect(verifyProt(msg, calcFCS)).toBe(-1);
  });
});

describe('verifyProtCharger', () => {
  it('returns 0 for a valid charger message', () => {
    // Protocol expects len === 21 for valid RD
    // '#' + 2 addr + 'RD' + 13 data + 2 BCD + '*'
    const body = '#00RDabcdefghijklm'; // 18 chars
    const bcd = calcFCS(body);
    const msg = body + bcd + '*'; // 18+2+1=21
    expect(msg.length).toBe(21);
    expect(verifyProtocolCharger(msg, calcFCS)).toBe(0);
  });

  it('returns -1 for too short message', () => {
    expect(verifyProtocolCharger('#*', calcFCS)).toBe(-1);
  });

  it('returns -1 for wrong start/end chars', () => {
    const body = '#00RDaaaallllBB';
    const bcd = calcFCS(body);
    expect(verifyProtocolCharger('@00RDaaaallllBB' + bcd + '*', calcFCS)).toBe(-1);
    expect(verifyProtocolCharger('#00RDaaaallllBB' + bcd + '#', calcFCS)).toBe(-1);
  });

  it('returns -2 for unknown command', () => {
    const body = '#00XZaaaallllBB';
    const bcd = calcFCS(body);
    expect(verifyProtocolCharger(body + bcd + '*', calcFCS)).toBe(-2);
  });

  it('returns -3 for BCD error', () => {
    // Use a valid 21-char message but with wrong BCD
    const body = '#00RDabcdefghijklm'; // 18 chars
    const wrongBcd = '00';
    const msg = body + wrongBcd + '*'; // 18+2+1=21
    expect(msg.length).toBe(21);
    expect(verifyProtocolCharger(msg, calcFCS)).toBe(-3);
  });

  it('returns -1 for RD with wrong length', () => {
    const body = '#00RDaaaallllBB'; // len = 15, should be 17
    const bcd = calcFCS(body);
    expect(verifyProtocolCharger(body + bcd + '*', calcFCS)).toBe(-1);
  });

  it('returns -1 for WD with non-multiple-of-4 data', () => {
    // WD, len1 = len - 12, len2 = len1 / 4, (len2*4) !== len1
    // Make len = 17, len1 = 5, not multiple of 4
    const body = '#00WDabcdefghijklm'; // len = 17, len1 = 5
    const bcd = calcFCS(body);
    expect(verifyProtocolCharger(body + bcd + '*', calcFCS)).toBe(-1);
  });
});
