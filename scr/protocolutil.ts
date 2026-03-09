/**
 * Verifies the protocol of a received message for the main protocol (starts with '@').
 * Returns:
 *   0   = OK
 *  -1   = Protocol error (format/length/structure)
 *  -2   = Unknown command
 *  -3   = Checksum (FCS/BCD) error
 */
export function verifyProt(msg: string, calcFCS: (input: string) => string): number {
  const len = msg.length;
  if (len < 3) return -1;
  if (msg[0] !== '@') return -1;
  if (msg[len - 1] !== '*') return -1;

  const cmd = msg[3];
  const subcmd = msg[4];

  if (cmd === 'R') {
    if (!('DPFC'.includes(subcmd))) return -2;
    if (subcmd === 'D' && len !== 21) return -1; // 17 body + 2 BCD + 1 * + 1 @ = 21
  } else if (cmd === 'W') {
    if (!('DJF'.includes(subcmd))) return -2;
    if (subcmd === 'D') {
      const len1 = len - 16; // 12 header + 2 BCD + 1 * + 1 @
      if (len1 <= 0 || len1 % 4 !== 0) return -1;
    }
  } else if (cmd === 'T') {
    if (subcmd !== 'S') return -2;
  } else if (cmd === 'E') {
    if (subcmd !== 'F') return -2;
  } else if (cmd === 'U') {
    if (!('DSEBTWRA'.includes(subcmd))) return -2;
  } else if (cmd === 'G') {
    if (subcmd !== 'C') return -2;
  } else {
    return -2;
  }

  // Check FCS/BCD
  const strtmp = msg.substring(0, len - 3);
  const strBCDOrig = msg.substring(len - 3, len - 1);
  const BCD = calcFCS(strtmp);
  if (BCD !== strBCDOrig) return -3;

  return 0;
}

/**
 * Verifies the protocol of a received message for the charger protocol (starts with '#').
 * Returns:
 *   0   = OK
 *  -1   = Protocol error (format/length/structure)
 *  -2   = Unknown command
 *  -3   = Checksum (FCS/BCD) error
 */
export function verifyProtocolCharger(msg: string, calcFCS: (input: string) => string): number {
  const len = msg.length;
  if (len < 3) return -1;
  if (msg[0] !== '#') return -1;
  if (msg[len - 1] !== '*') return -1;

  const cmd = msg[3];
  const subcmd = msg[4];

  if (cmd === 'R') {
    if (!('DPFC'.includes(subcmd))) return -2;
    if (subcmd === 'D' && len !== 21) return -1;
  } else if (cmd === 'W') {
    if (!('DJF'.includes(subcmd))) return -2;
    if (subcmd === 'D') {
      const len1 = len - 16;
      if (len1 <= 0 || len1 % 4 !== 0) return -1;
    }
  } else if (cmd === 'T') {
    if (subcmd !== 'S') return -2;
  } else if (cmd === 'E') {
    if (subcmd !== 'F') return -2;
  } else if (cmd === 'U') {
    if (!('DSEBTWRA'.includes(subcmd))) return -2;
  } else if (cmd === 'G') {
    if (subcmd !== 'C') return -2;
  } else {
    return -2;
  }

  // Check FCS/BCD
  const strtmp = msg.substring(0, len - 3);
  const strBCDOrig = msg.substring(len - 3, len - 1);
  const BCD = calcFCS(strtmp);
  if (BCD !== strBCDOrig) return -3;

  return 0;
}
