import { promises as fs } from 'fs';
import { hexToDWord } from './hexutil';

/**
 * Metadata information extracted from a HEX file.
 *
 * @property totalBytes - The total number of bytes represented in the HEX file.
 * @property totalLines - The total number of lines parsed from the HEX file.
 * @property entryPointAddress - The entry point address specified in the HEX file, or `null` if not present.
 */
export interface HexFileMeta {
  fileName?: string; // Optional property to hold the file name, can be set when reading from a file
  totalBytes: number;
  totalLines: number;
  entryPointAddress: number | null;
}

/**
 * Parses an Intel HEX file provided as an async iterable of strings and extracts metadata.
 *
 * Iterates through each line of the HEX file, counting the total number of data bytes (from data records),
 * the total number of lines, and extracting the entry point address if present.
 *
 * - For record type '00' (data record), it adds the byte count to the total.
 * - For record type '04' (extended linear address), it updates the high address (not returned in metadata).
 * - For record type '05' (start linear address), it extracts the entry point address.
 *
 * @param lines - An async iterable of strings, each representing a line from an Intel HEX file.
 * @returns A promise that resolves to a `HexFileMeta` object containing:
 *   - `totalBytes`: The total number of data bytes in the file.
 *   - `totalLines`: The total number of lines processed.
 *   - `entryPointAddress`: The entry point address if present, otherwise `null`.
 */
export async function getHexFileMetadata(lines: AsyncIterable<string>): Promise<HexFileMeta> {
  let totalBytes = 0;
  let totalLines = 0;
  let entryPointAddress: number | null = null;
  let AddrH = 0;
  for await (const lineRaw of lines) {
    //if (lineRaw.length === 0) continue;
    if (!lineRaw.startsWith(':')) {
        throw new Error(`Invalid line format at line ${totalLines + 1}: Line must start with ':'. Found: '${lineRaw}'`);
    }

    totalLines++;
    if (lineRaw.length < 9) continue;
    const recType = lineRaw.substring(7, 9);
    if (recType === '00') {
      const numByteStr = lineRaw.substring(1, 3);
      // Only count if numByteStr is valid hex
      if (/^[0-9a-fA-F]{2}$/.test(numByteStr)) {
        const nByte = hexToDWord(numByteStr);
        // console.log(`Line ${totalLines}: Record Type 00 with ${nByte} bytes (hex: ${numByteStr})`);
        totalBytes += nByte;
      }
      else {
        // Invalid numByteStr, ignore this line for byte counting
        console.warn(`Warning: Invalid byte count '${numByteStr}' in line ${totalLines}. Skipping byte count for this line.`);
      }
    } else if (recType === '04') {
      const st_addressH = lineRaw.substring(9, 13);
      AddrH = hexToDWord(st_addressH);
    } else if (recType === '05') {
      const EntryPointAddressH = hexToDWord(lineRaw.substring(9, 13));
      const EntryPointAddressL = hexToDWord(lineRaw.substring(13, 17));
      entryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
    } else if (recType === '01') {
      // End of file record, can break out of loop if desired, but we'll just continue to count lines
    }

    // ignore other recTypes for bytes/entryPoint
  }
  return { totalBytes, totalLines, entryPointAddress };
}

/**
 * Asynchronously retrieves metadata from a HEX file at the specified file path.
 *
 * This function checks if the file exists, opens it for reading, and extracts
 * metadata using the `getHexFileMetadata` function. If the file does not exist,
 * an error is thrown.
 *
 * @param filePath - The path to the HEX file whose metadata is to be retrieved.
 * @returns A promise that resolves to a `HexFileMeta` object containing the file's metadata.
 * @throws {Error} If the file does not exist or cannot be accessed.
 */
export async function getHexFileMeta(filePath: string): Promise<HexFileMeta> {
  try {
    await fs.access(filePath);
  } catch {
    throw new Error(`File '${filePath}' does not exist.`);
  }
  const file = await fs.open(filePath, 'r');
  try {
    let metadata = await getHexFileMetadata(file.readLines());
    metadata.fileName = filePath;
    return metadata;
  } finally {
    await file.close();
  }
}
  // Removed stray code and duplicate imports
