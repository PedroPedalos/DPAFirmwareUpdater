import { calcFCS } from "./serialhelper";

export const packetTerminator = '\r';
// Protocol command type
export type ProtocolCommand =
  | 'RP'  // Read Version
  | 'TH'  // Set Hex Total Size
  | 'US'  // Start Update STM32
  | 'UE'  // Erase STM32
  | 'UD'  // Send Update Data STM32
  | 'UU'  // Update Data Remainder STM32
  | 'UA'  // Set Address High STM32
  | 'UT'  // End Update STM32
  | 'UB'  // Start Update DSP
  | 'UX'  // Erase DSP
  | 'UY'  // Send Update Data DSP
  | 'UZ'  // Update Data Remainder DSP
  | 'UG'  // Set Address High DSP
  | 'UF'; // End Update DSP

// Parsed packet type
export type ParsedPacket = {
  raw: string;
  start: string;
  address: string;
  command: ProtocolCommand;
  errorCode?: string; // 2 bytes after command in device replies
  payload?: string;   // Optional, e.g. version string in RP reply
  data: string;       // For requests, the data field
  bcd: string;
  end: string;
};

/**
 * Parses a protocol line specific to the charger protocol.
 *
 * This function delegates to `parseProtocolLine` with the charger protocol prefix (`#`).
 * Returns a `ParsedPacket` object if the line is valid, or `null` otherwise.
 *
 * @param line - The input string representing a protocol line to be parsed.
 * @returns A `ParsedPacket` if parsing is successful; otherwise, `null`.
 */
export function parseChargerProtocolLine(line: string): ParsedPacket | null {
    return parseProtocolLine(line, '#')
}


/**
 * Parses a protocol line according to the custom serial protocol specification.
 *
 * The protocol line is expected to have the following structure:
 * - Starts with a specific start character (default '@')
 * - Contains a 2-character address
 * - Contains a 2-character command (must be one of the valid protocol commands)
 * - May contain a 2-digit error code and optional payload or data, depending on the command
 * - Ends with a 2-character BCD and a specific end character ('*')
 *
 * The function distinguishes between reply packets (with error codes) and regular packets,
 * extracting the error code and payload or data as appropriate.
 *
 * @param line - The protocol line to parse.
 * @param startChar - The expected start character (default is '@').
 * @returns A `ParsedPacket` object with the parsed fields, or `null` if the line is invalid.
 */
export function parseProtocolLine(line: string, startChar: string = '@'): ParsedPacket | null {
  if (!line || line.length < 8) return null;
  const start = line[0];
  const end = line[line.length - 1];
  if (start !== startChar || end !== '*') return null;
  const address = line.substring(1, 3);
  const command = line.substring(3, 5) as ProtocolCommand;
  const bcd = line.substring(line.length - 3, line.length - 1);
  const validCommands: ProtocolCommand[] = [
    'RP','TH','US','UE','UD','UU','UA','UT','UB','UX','UY','UZ','UG','UF'
  ];
  if (!validCommands.includes(command)) return null;

  let errorCode: string | undefined = undefined;
  let payload: string | undefined = undefined;
  let data = '';

  // Only treat as reply if errorCode is 2 digits and:
  // - for RP: there is at least 1 char of payload (after errorCode, before BCD)
  // - for others: there is nothing else between errorCode and BCD
  const possibleErrorCode = line.substring(5, 7);
  const afterError = line.substring(7, line.length - 3);
  if (/^[0-9]{2}$/.test(possibleErrorCode)) {
    if (
      (command === 'RP' && afterError.length > 0) ||
      (command !== 'RP' && afterError.length === 0)
    ) {
      errorCode = possibleErrorCode;
      if (command === 'RP') {
        payload = afterError;
      }
      data = '';
    } else {
      data = line.substring(5, line.length - 3);
    }
  } else {
    data = line.substring(5, line.length - 3);
  }

  return {
    raw: line,
    start,
    address,
    command,
    errorCode,
    payload,
    data,
    bcd,
    end,
  };
}

// Packet builder
export function buildProtocolPacket(
    command: ProtocolCommand,
    data: string,
    address: string = '00',
    startChar: string = '@'
): string {
  const body = `${startChar}${address}${command}${data}`;
  const bcd = calcFCS(body);
  return `${body}${bcd}*`;
}

// Packet builder
export function buildChargerProtocolPacket(
    command: ProtocolCommand,
    data: string,
    address: string = '00'
): string {
  return buildProtocolPacket(command, data, address, '#');
}

