import { SerialPort } from 'serialport';
import type readline from 'readline';
import { dwordToHexString, wordToHexString } from './hexutil';
import { buildChargerProtocolPacket } from './serialprotocol';

export enum ProtocolCommandTypes {
  CMD_VERSION = 0,
  CMD_START_UPDATE_STM32 = 1,
  CMD_START_UPDATE_DSP = 2,
  CMD_UPDATE_ERASE_STM32 = 3,
  CMD_UPDATE_ERASE_DSP = 4,
  CMD_UPDATE_ADDRESS_HIGH_STM32 = 5,
  CMD_SET_ADDRESS_STM32 = 6,
  CMD_UPDATE_ADDRESS_HIGH_DSP = 7,
  CMD_SET_ADDRESS_DSP = 8,
  CMD_UPDATE_DATA_REMAINDER_STM32 = 9,
  CMD_UPDATE_DATA_REMAINDER_DSP = 10,
  CMD_END_UPDATE_STM32 = 11,
  CMD_END_UPDATE_DSP = 12,
  CMD_RESET_BOOTLOADER = 13,
  CMD_TEST = 14,
  CMD_FULL_ERASE = 15,
  CMD_RESET_AREA_CODE = 16,
  CMD_GET_AREA_CODE = 17,
  CMD_SET_HEX_TOTAL_SIZE = 18,
  CMD_RESET = 19
}

let serialPort: SerialPort | null = null;

export function calcFCS(msg: string): string {
  let i: number;
  let intBCC: number, intASC: number;
  let strTemp: string, strBCC: string;
  let chTemp1: string;
  let bTemp: number;

  strTemp = msg;
  strBCC = "";
  intBCC = 0x00;

  for (i = 0; i < strTemp.length; i++) {
    chTemp1 = strTemp[i];
    intASC = chTemp1.charCodeAt(0);
    intBCC = intBCC ^ intASC;
  }
  bTemp = intBCC & 0xFF;
  strBCC = bTemp.toString(16).padStart(2, '0').toUpperCase();
  return strBCC;
}
export async function listPorts(): Promise<void> {
  const ports = await SerialPort.list();
  if (ports.length === 0) {
    console.log('No serial ports found.');
    return;
  }

  console.log('Available serial ports:');
  ports.forEach((port, index) => {
    console.log(`${index}: ${port.path} ${port.manufacturer ? '- ' + port.manufacturer : ''}`);
  });
}

export function printMainHelp(): void {
  console.log('Available commands:');
  console.log('  list    - list available serial ports');
  console.log('  connect - select and open a serial port');
  console.log('  help    - show this help');
  console.log('  exit    - exit the application');
}

export function printSessionHelp(): void {
  console.log('Connected session commands:');
  console.log("  <any text> - send text followed by newline to the device");
  console.log("  help       - show this help");
  console.log("  exit       - close the connection and quit");
}

export async function interactiveConnect(rl: readline.Interface): Promise<SerialPort | null> {
  const ports = await SerialPort.list();
  if (ports.length === 0) {
    console.log('No serial ports found.');
    return null;
  }

  console.log('Available serial ports:');
  ports.forEach((port, index) => {
    console.log(`${index}: ${port.path} ${port.manufacturer ? '- ' + port.manufacturer : ''}`);
  });

  const askPort = (): Promise<number> => {
    return new Promise((resolve) => {
      rl.question('Select port by number: ', (answer) => {
        const idx = Number.parseInt(answer, 10);
        resolve(idx);
      });
    });
  };

  const index = await askPort();
  if (!Number.isInteger(index) || index < 0 || index >= ports.length) {
    console.error('Invalid selection.');
    return null;
  }

  const selected = ports[index];
  console.log(`Opening port ${selected.path}...`);

  const port = new SerialPort({
    path: selected.path,
    baudRate: 115200,
    stopBits: 2,
    parity: 'none',
    dataBits: 8,

  });

  port.on('open', () => {
    console.log(`Connected to ${selected.path} at 115200 baud.`);
    printSessionHelp();

    rl.on('line', (line) => {
      const trimmed = line.trim();
      const lower = trimmed.toLowerCase();

      if (lower === 'exit') {
        console.log('Closing connection...');
        rl.close();
        port.close((err) => {
          if (err) {
            console.error('Error closing port:', err.message);
          }
          process.exit(0);
        });
        return;
      }

      if (lower === 'help') {
        printSessionHelp();
        return;
      }

      if (trimmed.length === 0) {
        return;
      }

      port.write(line + '\r', (err) => {
        if (err) {
          console.error('Error writing to port:', err.message);
        }
      });
    });
  });

  port.on('data', (data: Buffer) => {
    process.stdout.write(`<< ${data.toString()}`);
  });

  port.on('error', (err) => {
    console.error('Serial port error:', err.message);
  });

  return port;
}

export async function readLineWithTimeout(port: SerialPort, timeoutMs: number): Promise<string> {
  return new Promise<string>((resolve, reject) => {
    let buffer = '';
    let finished = false;

    const onData = (data: Buffer) => {
      if (finished) {
        return;
      }

      buffer += data.toString();

      // Look for either \r or \n as line terminator
      const rIndex = buffer.indexOf('\r');
      const nIndex = buffer.indexOf('\n');

      let endIndex = -1;
      if (rIndex !== -1 && nIndex !== -1) {
        endIndex = Math.min(rIndex, nIndex);
      } else if (rIndex !== -1) {
        endIndex = rIndex;
      } else if (nIndex !== -1) {
        endIndex = nIndex;
      }

      if (endIndex !== -1) {
        finished = true;
        const line = buffer.slice(0, endIndex);
        cleanup();
        resolve(line);
      }
    };

    const onError = (err: Error) => {
      if (finished) {
        return;
      }
      finished = true;
      cleanup();
      reject(err);
    };

    const cleanup = () => {
      clearTimeout(timer);
      port.off('data', onData);
      port.off('error', onError);
    };

    const timer = setTimeout(() => {
      if (finished) {
        return;
      }
      finished = true;
      cleanup();
      reject(new Error('Timeout waiting for line from serial port'));
    }, timeoutMs);

    port.on('data', onData);
    port.on('error', onError);
  });
}

export async function SendCommandCharger(port: SerialPort, command_type: ProtocolCommandTypes, address: string = ""): Promise<string> {
  let strTxBuf: string; 
  let BCD: string, strRx: string, st: string;
  let bufTmp: Uint8Array = new Uint8Array(1024);
  let RxData: Uint8Array = new Uint8Array(1024);
  let counter = 0;

  strRx = "";
  let ComRetryCounter = 0;

  // preset read timeout
  //serialPort1.ReadTimeout = 400;

  switch (command_type) {
    case ProtocolCommandTypes.CMD_VERSION: // VERSION
      strTxBuf = buildChargerProtocolPacket('RP', '');
      // strTxBuf = "#" + "00" + "RP";
      // BCD = calcFCS(strTxBuf);
      // strTxBuf = strTxBuf + BCD + "*\r";
      break;

    case ProtocolCommandTypes.CMD_START_UPDATE_STM32: // START UPDATE_STM32
      //st = dwordToHexString(SizeHEXFile);
      strTxBuf = buildChargerProtocolPacket('US', "0000" + "0000" /*+ st*/);
      // strTxBuf = "#" + "00" + "US" + "0000" + "0000" + st;
      // BCD = CalcFCS(strTxBuf);
      // strTxBuf = strTxBuf + BCD + "*\r";
      break;
    /*case ProtocolCommandTypes.CMD_UPDATE_ERASE_STM32: // ERASE SECTOR

      st = wordToHexString(SectorToErase);
      strTxBuf = "#" + "00" + "UE" + "0000" + st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_UPDATE_ADDRESS_HIGH_STM32: // UPDATE_ADDRESS HIGH

      st = wordToHexString(AddressH);
      strTxBuf = "#" + "00" + "UA" + "0000" + st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_SET_ADDRESS_STM32: // UPDATE_ADDRESS

      st = wordToHexString(AddressH);
      strTxBuf = "#" + "00" + "UH" + "0000" + st;
      st = wordToHexString(AddressL);
      strTxBuf += st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_END_UPDATE_STM32: // TERMINATE UPDATE
      strTxBuf = "#" + "00" + "UT" + "0000" + address;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_UPDATE_DATA_REMAINDER_STM32: // TERMINATE UPDATE
      strTxBuf = "#" + "00" + "UU" + "0000" + "0001";
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_START_UPDATE_DSP: // START UPDATE DSP
      st = dwordToHexString(SizeDSPFile);
      strTxBuf = "#" + "00" + "UB" + "0000" + "0001" + st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_END_UPDATE_DSP: // TERMINATE UPDATE
      strTxBuf = "#" + "00" + "UF" + "0000" + address;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_UPDATE_ERASE_DSP: // ERASE SECTOR
      st = wordToHexString(SectorToErase);
      strTxBuf = "#" + "00" + "UX" + "0000" + st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_UPDATE_ADDRESS_HIGH_DSP: // UPDATE_ADDRESS HIGH
      st = wordToHexString(AddressH);
      strTxBuf = "#" + "00" + "UG" + "0000" + st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_SET_ADDRESS_DSP: // SET ADDRESS
      st = wordToHexString(AddressH);
      strTxBuf = "#" + "00" + "UI" + "0000" + st;
      st = wordToHexString(AddressL);
      strTxBuf += st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_UPDATE_DATA_REMAINDER_DSP: // TERMINATE UPDATE
      strTxBuf = "#" + "00" + "UZ" + "0000" + "0001";
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_RESET_BOOTLOADER: // 
      strTxBuf = "#" + "00" + "RB";
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_TEST: // 
      strTxBuf = "#";
      //BCD = CalcFCS(strTxBuf);
      //strTxBuf = strTxBuf + BCD + "*\r";
      //strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_FULL_ERASE: // 
      strTxBuf = "#" + "00" + "EF";
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_RESET_AREA_CODE: // 
      strTxBuf = "#" + "00" + "RC";
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_GET_AREA_CODE: // 
      strTxBuf = "#" + "00" + "GC";
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_SET_HEX_TOTAL_SIZE: // START UPDATE_STM32
      let total: number;
      total = SizeHEXFile + SizeDSPFile;
      st = dwordToHexString(total);
      strTxBuf = "#" + "00" + "TH" + "0000" + "0000" + st;
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
    case ProtocolCommandTypes.CMD_RESET: // VERSION
      strTxBuf = "#" + "00" + "WJ" + "A5A5";
      BCD = CalcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;*/
    default:
      strTxBuf = "#" + "00" + "RP";
      BCD = calcFCS(strTxBuf);
      strTxBuf = strTxBuf + BCD + "*\r";
      break;
  }
  port.flush();
  await new Promise<void>((resolve, reject) => {
    port.write(strTxBuf, (err) => {
      if (err) reject(err);
      else resolve();
    });
  });


  strRx = await readLineWithTimeout(port, 1000);
  console.log(`Sent: ${strTxBuf} Received: ${strRx}`);
  return strRx;

}
