/**
 * Extracts the decimal value that appears after the first '=' character in a string.
 *
 * Example: "Value=123" -> 123
 *
 * @param source Full input string containing an '=' followed by a decimal integer.
 * @returns Parsed decimal number.
 * @throws {Error} If no '=' is present or the substring after '=' is not a valid integer.
 */
export function getValueDecimal(source: string): number {
  const equalsIndex = source.indexOf("=");
  if (equalsIndex === -1) {
    throw new Error("getValueDecimal: input does not contain '='");
  }

  const valuePart = source.slice(equalsIndex + 1).trim();
  const value = Number.parseInt(valuePart, 10);

  if (Number.isNaN(value)) {
    throw new Error(`getValueDecimal: invalid decimal value '${valuePart}'`);
  }

  return value;
}

/**
 * Converts an unsigned 8-bit value (0-255) to a 2-character uppercase hexadecimal string.
 *
 * Example: 15 -> "0F", 255 -> "FF".
 *
 * @param value Unsigned 8-bit value.
 * @returns 2-character uppercase hexadecimal representation.
 * @throws {RangeError} If value is outside the range 0x00-0xFF or not an integer.
 */
export function byteToHexString(value: number): string {
  validateIntegerRange(value, 0x00, 0xff, "byteToHexString");
  return toFixedWidthHex(value, 2);
}

/**
 * Converts an unsigned 16-bit value (0-65535) to a 4-character uppercase hexadecimal string.
 *
 * Example: 4660 (0x1234) -> "1234".
 *
 * @param value Unsigned 16-bit value.
 * @returns 4-character uppercase hexadecimal representation.
 * @throws {RangeError} If value is outside the range 0x0000-0xFFFF or not an integer.
 */
export function wordToHexString(value: number): string {
  validateIntegerRange(value, 0x0000, 0xffff, "wordToHexString");
  return toFixedWidthHex(value, 4);
}

/**
 * Converts an unsigned 32-bit value (0-4294967295) to an 8-character uppercase hexadecimal string.
 *
 * Example: 305419896 (0x12345678) -> "12345678".
 *
 * @param value Unsigned 32-bit value.
 * @returns 8-character uppercase hexadecimal representation.
 * @throws {RangeError} If value is outside the range 0x00000000-0xFFFFFFFF or not an integer.
 */
export function dwordToHexString(value: number): string {
  validateIntegerRange(value, 0x00000000, 0xffffffff, "dwordToHexString");
  // Force unsigned 32-bit to match C# UInt32 behavior.
  const unsignedValue = value >>> 0;
  return toFixedWidthHex(unsignedValue, 8);
}

/**
 * Parses a hexadecimal string into an unsigned 8-bit value (0-255).
 *
 * Accepts optional leading/trailing whitespace and both upper/lowercase digits.
 *
 * @param hexValue Hexadecimal string (e.g., "0F", "ff").
 * @returns Parsed byte value in the range 0x00-0xFF.
 * @throws {Error} If the string is not a valid hex value within range.
 */
export function hexToByte(hexValue: string): number {
  const value = parseHex(hexValue, "hexToByte");
  validateIntegerRange(value, 0x00, 0xff, "hexToByte");
  return value;
}

/**
 * Parses a hexadecimal string into an unsigned 16-bit value (0-65535).
 *
 * @param hexValue Hexadecimal string (e.g., "1234").
 * @returns Parsed UInt16 value in the range 0x0000-0xFFFF.
 * @throws {Error} If the string is not a valid hex value within range.
 */
export function hexToWord(hexValue: string): number {
  const value = parseHex(hexValue, "hexToWord");
  validateIntegerRange(value, 0x0000, 0xffff, "hexToWord");
  return value;
}

/**
 * Parses a hexadecimal string into an unsigned 32-bit value (0-4294967295).
 *
 * @param hexValue Hexadecimal string (e.g., "12345678").
 * @returns Parsed UInt32 value in the range 0x00000000-0xFFFFFFFF.
 * @throws {Error} If the string is not a valid hex value within range.
 */
export function hexToDWord(hexValue: string): number {
  const value = parseHex(hexValue, "hexToDWord");
  // Coerce to unsigned 32-bit like C#'s UInt32.
  return value >>> 0;
}

/**
 * Converts a number to a fixed-width, zero-padded, uppercase hexadecimal string.
 *
 * @param value Integer value to convert.
 * @param width Desired string width in hex digits.
 * @returns Uppercase zero-padded hexadecimal string of the given width.
 */
function toFixedWidthHex(value: number, width: number): string {
  const hex = value.toString(16).toUpperCase();
  return hex.padStart(width, "0");
}

/**
 * Validates that a numeric value is an integer within a given inclusive range.
 *
 * @param value Value to validate.
 * @param min Inclusive minimum allowed value.
 * @param max Inclusive maximum allowed value.
 * @param contextName Name of the calling function for clearer error messages.
 * @throws {RangeError} If the value is not an integer or is out of range.
 */
function validateIntegerRange(value: number, min: number, max: number, contextName: string): void {
  if (!Number.isInteger(value)) {
    throw new RangeError(`${contextName}: value must be an integer`);
  }
  if (value < min || value > max) {
    throw new RangeError(
      `${contextName}: value ${value} is out of range [${min}, ${max}]`,
    );
  }
}

/**
 * Parses a hexadecimal string into a non-negative integer.
 *
 * @param hexValue Hexadecimal string to parse.
 * @param contextName Name of the calling function for clearer error messages.
 * @returns Parsed non-negative integer.
 * @throws {Error} If the input is empty or not a valid hexadecimal value.
 */
function parseHex(hexValue: string, contextName: string): number {
  const trimmed = hexValue.trim();
  if (trimmed.length === 0) {
    throw new Error(`${contextName}: hex string is empty`);
  }

  const value = Number.parseInt(trimmed, 16);

  if (Number.isNaN(value) || value < 0) {
    throw new Error(`${contextName}: invalid hexadecimal value '${hexValue}'`);
  }

  return value;
}
