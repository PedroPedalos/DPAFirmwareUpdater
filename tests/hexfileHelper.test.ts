import { getHexFileMetadata, getHexFileMeta, HexFileMeta } from '../scr/hexfileHelper';
import { promises as fs } from 'fs';
import path from 'path';

describe('parseHexLines', () => {
  it('parses a typical custom hex file', async () => {
    const lines = [
      ':000000000000000', // too short, counted as line
      ':FF4567000000000', // recType '00', numByteStr '12' (18)
      ':234567040000000', // recType '04'
      ':234567050000000', // recType '05'
      ':234567010000000', // recType '01'
      ':104567000000000', // recType '00', numByteStr '12' (18)
    ];
    // Wrap array as async iterable
    async function* asyncLines() { for (const l of lines) yield l; }
    const meta = await getHexFileMetadata(asyncLines());
    expect(meta.totalLines).toBe(6); // all lines, including too short one
    expect(meta.totalBytes).toBe(271);
    expect(meta.entryPointAddress).toBe(0); // '05' line, substrings are '0000', '0000'
  });

  it('handles empty input', async () => {
    async function* empty() {}
    const meta = await getHexFileMetadata(empty());
    expect(meta.totalLines).toBe(0);
    expect(meta.totalBytes).toBe(0);
    expect(meta.entryPointAddress).toBeNull();
  });

  it('throws if a line does not start with ":"', async () => {
    const lines = [
      '1234567000000000', // does not start with ':'
      ':1234567000000000', // valid
    ];
    async function* asyncLines() { for (const l of lines) yield l; }
    await expect(getHexFileMetadata(asyncLines())).rejects.toThrow("Invalid line format at line 1: Line must start with ':'");
  });
});

describe('getHexFileMeta', () => {
  const tmpFile = path.join(process.cwd(), 'test_hexfile.txt');
  const fileLines = [
    ':1045670000000000', // recType '00', numByteStr '12' (18)
    ':2345670400000000', // recType '04'
    ':2345670500010002', // recType '05'
    ':2345670100000000', // recType '01'
    ':2045670000000000', // recType '00', numByteStr '12' (18)
  ];

  beforeAll(async () => {
    await fs.writeFile(tmpFile, fileLines.join('\n'), 'utf8');
  });
  afterAll(async () => {
    await fs.unlink(tmpFile);
  });

  it('reads and parses a file', async () => {
    const meta = await getHexFileMeta(tmpFile);
    expect(meta.totalLines).toBe(5);
    expect(meta.totalBytes).toBe(48);
    expect(meta.entryPointAddress).toBe(65538); // '05' line, substrings are '0001', '0002' -> 0x00010000 + 0x0002 = 65538
  });

  it('throws if file does not exist', async () => {
    await expect(getHexFileMeta('nonexistent_file.txt')).rejects.toThrow(/does not exist/);
  });
});

describe('Test opening a real charger hex file', () => {
  const chargerFile = path.join(process.cwd(), './tests/hexfiles/Charger_G0B0.hex');
  

  it('reads and parses a charger hex file', async () => {
    const meta = await getHexFileMeta(chargerFile);
    expect(meta.totalLines).toBe(8616);
    expect(meta.totalBytes).toBe(137716);
    expect(meta.entryPointAddress).toBe(134403981); // '05' line, substrings are '0001', '0002' -> 0x00010000 + 0x0002 = 65538
  });

  it('throws if file does not exist', async () => {
    await expect(getHexFileMeta('nonexistent_file.txt')).rejects.toThrow(/does not exist/);
  });
});

describe('Test opening a real RX hex file', () => {
  const receiverFile = path.join(process.cwd(), './tests/hexfiles/Tx_L4.hex');
  

  it('reads and parses a real receiver hex file', async () => {
    const meta = await getHexFileMeta(receiverFile);
    expect(meta.totalLines).toBe(9688);
    expect(meta.totalBytes).toBe(154876);
    expect(meta.entryPointAddress).toBe(134346337); // '05' line, substrings are '0001', '0002' -> 0x00010000 + 0x0002 = 65538
  });

  it('throws if file does not exist', async () => {
    await expect(getHexFileMeta('nonexistent_file.txt')).rejects.toThrow(/does not exist/);
  });
});
