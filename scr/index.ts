import readline from 'readline';
import { interactiveConnect, listPorts, printMainHelp } from './serialhelper';
import { BaseUpdater } from './baseupdater';
import { getHexFileMeta } from './hexfileHelper';
import path from 'path';
import { NeptuneTXUpdater } from './neptunetxupdater';
import { TritonUpdater } from './tritonupdater';

async function main() {
  const rl = readline.createInterface({
    input: process.stdin,
    output: process.stdout,
  });

  const askCommand = (): Promise<string> => {
    return new Promise((resolve) => {
      rl.question("Command (list, connect, help, exit): ", (answer) => {
        resolve(answer.trim().toLowerCase());
      });
    });
  };

  console.log("Firmware Update CLI");
  printMainHelp();

  // Simple command loop before connecting. Once 'connect' is chosen,
  // connect() takes over the readline handling and process lifetime.
  while (true) {
    const command = await askCommand();

    switch (command) {
      case 'list':
        await listPorts();
        break;
      case 'connect':
        await interactiveConnect(rl);
        return; // connect() controls exit afterwards
      case 'help':
        printMainHelp();
        break;
      case 'upgrade':
        const updater1 = new TritonUpdater();
        const deviceInfo1 = await updater1.findDevice();
        if (deviceInfo1) {
          console.log(`Starting upgrade of device: ${deviceInfo1.identifier} on port ${deviceInfo1.port}`);
          await updater1.updateFirmware(path.join(process.cwd(), './tests/hexfiles/Tx_L4.hex'));
        } else {
          console.log('No device found.');
        }
        break;
      case 'exit':
        console.log('Exiting...');
        rl.close();
        process.exit(0);
      case '1':
        const updater = new NeptuneTXUpdater();
        const deviceInfo = await updater.findDevice();
        if (deviceInfo) {
          console.log(`Device found: ${deviceInfo.identifier} on port ${deviceInfo.port}`);
        } else {
          console.log('No device found.');
        }
        break;
      case '2':
        const metadata = await getHexFileMeta(path.join(process.cwd(), './tests/hexfiles/Tx_L4.hex'));
        console.log(`Hex file metadata: Total Lines=${metadata.totalLines}, Total Bytes=${metadata.totalBytes}, Entry Point Address=${metadata.entryPointAddress}`);
        break;
      case '3':
        const neptuneUpdater = new NeptuneTXUpdater();
        await neptuneUpdater.updateFirmware(path.join(process.cwd(), './tests/hexfiles/Tx_L4.hex'), path.join(process.cwd(), './tests/hexfiles/Charger_G0B0.hex'));
        break;
      default:
        console.log("Unknown command. Type 'help' to see available commands.");
        break;
    }
  }
}

main().catch((err) => {
  console.error('Unhandled error:', err);
  process.exit(1);
});
