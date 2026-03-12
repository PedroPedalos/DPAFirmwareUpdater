import { promises as fs } from 'fs';
import { SerialPort } from "serialport";
import { BaseUpdater, DeviceType } from "./baseupdater";
import { getHexFileMeta, HexFileMeta } from "./hexfileHelper";
import { buildChargerProtocolPacket, buildProtocolPacket, CMD_SEND_DATA, CMD_SEND_DATA_DSP, CMD_START_UPDATE_DSP, CMD_UPDATE_ADDRESS_HIGH_DSP, CMD_UPDATE_ADDRESS_HIGH_STM32, CMD_UPDATE_DATA_REMAINDER_DSP, CMD_UPDATE_DATA_REMAINDER_STM32, CMD_UPDATE_ERASE_DSP } from "./serialprotocol";
import { readLineWithTimeout } from "./serialhelper";
import { verifyProtocol } from "./protocolutil";
import { dwordToHexString, hexToDWord, wordToHexString } from "./hexutil";

export class NeptuneTXUpdater extends BaseUpdater {
    private serialPort: SerialPort<any> | null = null;
    private bootloader_area_code = false;
    
    constructor() {
        // Construct for NeptuneTX with '@' start char and default verifyProtocol function 
        super( '@', verifyProtocol);
    }

    public async updateFirmware(hexFilePath: string, dspFilePath: string): Promise<void> {
        console.log(`Starting NeptuneTX firmware update with HEX file: ${hexFilePath} and DSP file: ${dspFilePath}`);

        // Do update steps specific to NeptuneTX here, using methods from BaseUpdater as needed.
        // 1. Get HEX file metadata
        const deviceInfo = await this.findDevice();

        if (!deviceInfo || deviceInfo.type !== DeviceType.TRANSMITTER) {
            console.error('No NeptuneTX device found. Cannot update firmware.');
            return;
        }
        console.log(`NeptuneTX device found: ${deviceInfo.identifier} on port ${deviceInfo.port}`);

        // 2. Get HEX and DSP file info (size, number of lines, etc.) - this would be a method you implement to read the HEX file and extract metadata
        console.log(`Getting hex file info for ${hexFilePath} for firmware update...`);
        const hexFileMetadataInfo = await getHexFileMeta(hexFilePath);
        console.log(`Hex file metadata: Total Bytes = ${hexFileMetadataInfo.totalBytes}, Total Lines = ${hexFileMetadataInfo.totalLines}, Entry Point Address = ${hexFileMetadataInfo.entryPointAddress}`);

        console.log(`Getting DSP file info for ${dspFilePath} for firmware update...`);
        const dspFileMetadataInfo = await getHexFileMeta(dspFilePath);
        console.log(`DSP file metadata: Total Bytes = ${dspFileMetadataInfo.totalBytes}, Total Lines = ${dspFileMetadataInfo.totalLines}, Entry Point Address = ${dspFileMetadataInfo.entryPointAddress}`);

        // 3. Open serial port 
        console.log(`Opening serial port ${deviceInfo.port} for firmware update...`);
        this.serialPort = await this.OpenSerialPort(deviceInfo.port);
        console.log(`Serial port ${deviceInfo.port} opened successfully.`);

        // 4. Check device type and get current firmware version
        const firmwareVersion = await this.getFirmwareVersion(deviceInfo.port);
        console.log(`Current firmware version: ${firmwareVersion}`);

        // 5. Send firmware update commands according to the protocol, using buildProtocolPacket or buildChargerProtocolPacket as needed
        if (this.bootloader_area_code) {
            await this.sendHexTotalSize(this.serialPort, hexFileMetadataInfo.totalBytes + dspFileMetadataInfo.totalBytes);
        }

        await this.sendStartUpdate(this.serialPort, hexFileMetadataInfo.totalBytes);

        // Maybe erase sector 0 first, if required by the protocol
        await this.sendEraseSector(this.serialPort, 0);

        // 6. Send the actual firmware data in chunks, handling responses and errors as needed
        // This would involve reading the HEX and DSP files, sending data packets, and waiting for acknowledgments from the device
        await this.sendStmFirmware(hexFileMetadataInfo);
        
        console.log('Firmware data sending completed.');

        // Sleep for a short time before starting DSP update, if needed
        await new Promise(resolve => setTimeout(resolve, 3000));

        await this.sendStartUpdateDSP(this.serialPort, dspFileMetadataInfo.totalBytes);

        await this.sendEraseSectorDSP(this.serialPort, 0);

        await this.sendDSPFirmware(dspFileMetadataInfo);
        
        console.log('DSP firmware data sending completed.');

        // Close port and end update process
        this.serialPort.flush();
        this.serialPort.close();
        console.log('NeptuneTX firmware update process completed.');
    }

    private async getFirmwareVersion(portName: string): Promise<string | null> {
        try {
            const packet = buildProtocolPacket('RP', '');
            
            const reply = await this.SendCommand(this.serialPort!, packet);
            
        
        if (reply.includes(this.NeptuneIdentifier)) {
            const fwversion =  reply.substring(11, 32).split(' ');
            const ver = this.getVersion(fwversion[0]);
                
                if (this.isVersionMinorOf(ver,1,0,6))
                {
                    this.bootloader_area_code = false;
                }
                else
                {
                    this.bootloader_area_code = true;
                }
            return fwversion[0] ? fwversion[0] : null;
        }
        else {
            throw new Error('Unexpected RP command response: ' + reply);
        }
        } catch (error) {
            console.error(`Error getting firmware version from port ${portName}:`, error);
            throw error;
        }
    }

    private async sendHexTotalSize(port: SerialPort, totalSize: number): Promise<void> {
        try {
            const totalAsHex = dwordToHexString(totalSize);
            const packet = buildProtocolPacket('TH', "00000000" + totalAsHex);
            
            const reply = await this.SendCommandAndParse(this.serialPort!, packet);
            if (!reply || reply.errorCode !== '00') {
                throw new Error(`Error sending hex+dsp total size (${packet}), device responded with error code ${reply?.errorCode}`);
            }
        } catch (error) {
            console.error(`Error sending hex+dsp total size to port ${port.path}:`, error);
            throw error;
        }
    }

    private async sendStartUpdate(port: SerialPort, hexSize: number): Promise<void> {
        try {
            const hexAsHex = dwordToHexString(hexSize);
            const packet = buildProtocolPacket('US', "00000000" + hexAsHex);
            
            const reply = await this.SendCommandAndParse(this.serialPort!, packet);

            if (!reply || reply.errorCode !== '00') {
                throw new Error(`Error sending start update command, device responded with error code ${reply?.errorCode}`);
            }
            
        } catch (error) {
            console.error(`Error sending start update command to port ${port.path}:`, error);
            throw error;
        }
    }

    private async sendEraseSector(port: SerialPort, sectorToErase: number): Promise<void> {
        try {
            const wordAsHex = wordToHexString(sectorToErase);
            const packet = buildProtocolPacket('UE', "0000" + wordAsHex);
            
            const reply = await this.SendCommandAndParse(this.serialPort!, packet, 2000);

            if (!reply || reply.errorCode !== '00') {
                throw new Error(`Error erasing sector ${sectorToErase}: device responded with error code ${reply?.errorCode}`);
            }
            
        } catch (error) {
            console.error(`Error sending erase sector command to port ${port.path}:`, error);
            throw error;
        }
    }

    private async sendStartUpdateDSP(port: SerialPort, hexSize: number): Promise<void> {
        console.log(`Sending start update command for DSP with size ${hexSize} bytes...`);
        try {
            const hexAsHex = dwordToHexString(hexSize);
            const packet = buildProtocolPacket(CMD_START_UPDATE_DSP, "00000001" + hexAsHex);
            
            const reply = await this.SendCommandAndParse(this.serialPort!, packet);

            if (!reply || reply.errorCode !== '00') {
                throw new Error(`Error sending start update command, device responded with error code ${reply?.errorCode}`);
            }
            
        } catch (error) {
            console.error(`Error sending start update command to port ${port.path}:`, error);
            throw error;
        }
    }

    private async sendEraseSectorDSP(port: SerialPort, sectorToErase: number): Promise<void> {
        console.log(`Erasing DSP sector ${sectorToErase}...`);
        try {
            const wordAsHex = wordToHexString(sectorToErase);
            const packet = buildProtocolPacket(CMD_UPDATE_ERASE_DSP, "0000" + wordAsHex);
            
            const reply = await this.SendCommandAndParse(this.serialPort!, packet, 3000);

            if (!reply || reply.errorCode !== '00') {
                throw new Error(`Error erasing sector ${sectorToErase}: device responded with error code ${reply?.errorCode}`);
            }
            
        } catch (error) {
            console.error(`Error sending erase sector command to port ${port.path}:`, error);
            throw error;
        }
    }

    private async sendStmFirmware(hexFileInfo: HexFileMeta): Promise<void> {
        // Open the file
        const file = await fs.open(hexFileInfo.fileName!, 'r');

        let num_line = 0;
        let Progress2 = 0;
        let OldProgress = 0;
        let AddrH = 0;
        let currentAddress = 0;
        let currentAddressOld = 0;
        let fwData = "";
        let nByteOld = 0;
        for await (const line of file.readLines()) {
            try {
                // extract the record type and byte count
                const rec_type = line.substring(7, 9);
                const num_byte = line.substring(1, 3);

                if (num_line == 5634)
                {
                    Progress2 = 1;
                }

                switch (rec_type)
                {
                    case "00":
                        let numOfBytes = hexToDWord(num_byte) * 2;
                        // extract the address

                        const st_addressL = line.substring(3, 7);
                        const AddrL = hexToDWord(st_addressL);
                        currentAddress = AddrL + (AddrH << 16);
                        // extract the string including the address
                        fwData = line.substring(3, 7) + line.substring(9, 9 + numOfBytes);

                        if (currentAddress == 0x8026A40)
                        {
                            Progress2 = 1;
                        }

                        // See if there are any address gaps in the HEX file.
                        if (currentAddress - currentAddressOld != nByteOld)
                        {
                            // we send a memory of the current block
                            const packet = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_STM32, "00000001");
                            const reply = await this.SendCommandAndParse(this.serialPort!, packet, 3000);
                            if (!reply || reply.errorCode !== '00')
                            {
                                console.error("Communication error! Firmware upgrade failed!");
                                throw new Error(`Failed to send block data due to device error: ${reply?.errorCode}`);
                            }
                        }

                    // retry_send_command1:
                        // Send hex data packet
                        const packet = buildProtocolPacket(CMD_SEND_DATA, "0000" + fwData);
                        const RxBuffer = await this.SendCommandAndParse(this.serialPort!, packet, 500);
                        if (!RxBuffer || RxBuffer.errorCode !== '00')
                        {
                            console.error("Communication error! Firmware upgrade failed!");
                            throw new Error(`Failed to send block data due to device error: ${RxBuffer?.errorCode}`);
                        }
                        
                        currentAddressOld = currentAddress;
                        nByteOld = numOfBytes / 2;

                        break;
                    case "04":
                        // address high
                        // we send a memory of the current block
                        const packet2 = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_STM32, "00000001");
                        const reply = await this.SendCommandAndParse(this.serialPort!, packet2);
                        if (!reply || reply.errorCode !== '00')
                        {
                            console.error("Communication error! Firmware upgrade failed!");
                            throw new Error(`Failed to send block data due to device error: ${reply?.errorCode}`);
                        }

                        const st_addressH = line.substring(9, 9 + 4);
                        AddrH = hexToDWord(st_addressH);
                    // retry_send_command2:
                        const data = wordToHexString(AddrH & 0xFFFF);
                        const packet3 = buildProtocolPacket(CMD_UPDATE_ADDRESS_HIGH_STM32, "0000" + data);
                        const reply3 = await this.SendCommandAndParse(this.serialPort!, packet3);
                        if (!reply3 || reply3.errorCode !== '00')
                        {
                            console.error("Communication error! Firmware upgrade failed!");
                            throw new Error(`Failed to send block data due to device error: ${reply3?.errorCode}`);
                        }
                        break;
                    case "05":
                        // entry point
                        const EntryPointAddressH = hexToDWord(line.substring(9, 13));
                        const EntryPointAddressL = hexToDWord(line.substring(13, 17));
                        const EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                        break;
                    case "01":
                    default:
                        break;
                }

                if (num_line == 29)
                {
                    Progress2 = 1;

                }
                num_line++;
                Progress2 = Math.trunc((num_line * 100) / hexFileInfo.totalLines);
                if (Progress2 != OldProgress)
                {
                    console.log(`Progress: ${Progress2}%`);
                    OldProgress = Progress2;
                    if (Progress2 > 100) Progress2 = 100;
                }
            } catch (error) {
                console.error(`Error processing line ${num_line} of HEX file:`, error);
                await file.close();
                throw error;
            }
        } 
        
        console.log('Firmware data sending completed.');
    }

    private async sendDSPFirmware(dspFileInfo: HexFileMeta): Promise<void> {
        console.log(`Starting to send DSP firmware data from file ${dspFileInfo.fileName} with total size ${dspFileInfo.totalBytes} bytes...`);
        // Open the file
        const file = await fs.open(dspFileInfo.fileName!, 'r');

        let num_line = 0;
        let Progress2 = 0;
        let OldProgress = 0;
        let AddrH = 0;
        let currentAddress = 0;
        let currentAddressOld = 0;
        let fwData = "";
        let nByteOld = 0;
        let Current_Size = 0;
        for await (const line of file.readLines()) {
            try {
                // extract the record type and byte count
                const rec_type = line.substring(7, 9);
                const num_byte = line.substring(1, 3);

                if (num_line == 5464)
                {
                    Progress2 = 1;
                }

                switch (rec_type)
                {
                    case "00":
                        let numOfBytes = hexToDWord(num_byte) * 2;
                        // extract the address

                        const st_addressL = line.substring(3, 7);
                        const AddrL = hexToDWord(st_addressL);
                        currentAddress = AddrL + (AddrH << 16);
                        // extract the string including the address
                        fwData = line.substring(3, 7) + line.substring(9, 9 + numOfBytes);

                        
                        // vediamo se ci sono "salti di adrress nel file HEX
                        if (currentAddress - currentAddressOld != nByteOld)
                        {
                            // we send a memory of the current block
                            const packet = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_DSP, "00000001");
                            const reply = await this.SendCommandAndParse(this.serialPort!, packet, 3000);
                            if (!reply || reply.errorCode !== '00')
                            {
                                console.error("Communication error! Firmware upgrade failed!");
                                throw new Error(`Failed to send DSP block data due to device error: ${reply?.errorCode}`);
                            }
                        }

                    //retry_send_command1:

                        // Send hex data packet
                        const packet = buildProtocolPacket(CMD_SEND_DATA_DSP, "0000" + fwData);
                        const RxBuffer = await this.SendCommandAndParse(this.serialPort!, packet, 800);
                        if (!RxBuffer || RxBuffer.errorCode !== '00')
                        {
                            console.error("Communication error! Firmware upgrade failed!");
                            throw new Error(`Failed to send block data due to device error: ${RxBuffer?.errorCode}`);
                        }
                        
                        
                        currentAddressOld = currentAddress;
                        nByteOld = numOfBytes / 2;

                        break;
                    case "04":
                        // address high


                        //// inviamo una memorizzazione del blocco corrente
                        // we send a memory of the current block
                        const packet2 = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_DSP, "00000001");
                        const reply = await this.SendCommandAndParse(this.serialPort!, packet2, 3000);
                        if (!reply || reply.errorCode !== '00')
                        {
                            console.error("Communication error! Firmware upgrade failed!");
                            throw new Error(`Failed to send DSP block data due to device error: ${reply?.errorCode}`);
                        }

                        const st_addressH = line.substring(9, 9 + 4);
                        AddrH = hexToDWord(st_addressH);
                    // retry_send_command2:
                        const data = wordToHexString(AddrH & 0xFFFF);
                        const packet3 = buildProtocolPacket(CMD_UPDATE_ADDRESS_HIGH_DSP, "0000" + data);
                        const reply3 = await this.SendCommandAndParse(this.serialPort!, packet3);
                        if (!reply3 || reply3.errorCode !== '00')
                        {
                            console.error("Communication error! Firmware upgrade failed!");
                            throw new Error(`Failed to send block data due to device error: ${reply3?.errorCode}`);
                        }
                        break;
                    case "05":
                        // entry point
                        const EntryPointAddressH = hexToDWord(line.substring(9, 13));
                        const EntryPointAddressL = hexToDWord(line.substring(13, 17));
                        const EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                        break;
                    case "01":
                    default:
                        break;

                }
                if (num_line == 29)
                {
                    Progress2 = 1;
                }
                num_line++;

                Progress2 = Math.trunc((num_line * 100) / dspFileInfo.totalLines);
                if (Progress2 != OldProgress)
                {
                    console.log(`Progress: ${Progress2}%`);
                    OldProgress = Progress2;
                    if (Progress2 > 100) Progress2 = 100;
                }
            } catch (error) {
                console.error(`Error processing line ${num_line} of DSP HEX file:`, error);
                await file.close();
                throw error;
            }

        }

        const packet2 = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_DSP, "00000001");
        const reply = await this.SendCommandAndParse(this.serialPort!, packet2);
        if (!reply || reply.errorCode !== '00')
        {
            console.error("Communication error! Firmware upgrade failed!");
            throw new Error(`Failed to send DSP block data due to device error: ${reply?.errorCode}`);
        }
        console.log('Firmware data sending completed.');

    }

    

//     public  MainThread(): void
//         {
//             string path;
//             //int nLine = 1;
//             bool bResult = true;
//             bool bReceivedChar = false;
//             bRunning = true;
//             //int CountSyncChar = 0;
//             int res, res2, res3, res4, res6, res7;
//             string RxBuffer;
//             int index_freq = 0;
//             int i;
//             string line;
//             bool parse_file = true;
//             long tot_line = 0;
//             long tot_line_dsp = 0;
//             long tot_line_hex = 0;
//             long num_line;
//             UInt32[] SectAddr;
//             UInt32[] SectLength;
//             int SectCounter = 0;
//             string st_length, st_addr, st_byte, st;
//             UInt32 sect_lenght, run_addr;
//             Int32 CounterCurrentSection = 0;
//             int Status = 0;
//             int calcCRC = 0;
//             Int32 n_int = 0;
//             int Progress, OldProgress;
//             int AppPresent = 0;
//             int timeout_counter = 0;
//             //int number_version = 0;



//             //buff = new byte[5];
//             SectAddr = new UInt32[30];
//             SectLength = new UInt32[30];
//             //block_str = new string[200];


//             //            res = SendFlashExtBurner();

//             //res = SendFlashIntProg();
//             FlagFase3 = false;
//             path = Application.StartupPath;

//             //Form1.Text = " Upgrade 240 Ver. 1.00 - 23/09/10";
//             //this.Text = " RS232 Flash Burner TMS320F240 Ver. 1.00 - 15/11/10";

//             StreamReader sr = new StreamReader(FileHEX);
//             StreamReader sr2 = new StreamReader(FileHEX);
//             StreamReader sr3 = new StreamReader(FileHEX);
//             StreamReader sr4 = new StreamReader(FileHEX);

//             StreamReader sr5 = new StreamReader(FileDSP);
//             StreamReader sr6 = new StreamReader(FileDSP);
//             StreamReader sr7 = new StreamReader(FileDSP);
//             StreamReader sr8 = new StreamReader(FileDSP);


//             line = null;

//             // conteggio linee file HEX
//             do
//             {
//                 line = sr.ReadLine();
//                 if (line != null)
//                     tot_line++;



//             } while (line != null && parse_file == true);


//             sr.Close();

//             // conteggio linee file HEX
//             do
//             {
//                 line = sr5.ReadLine();
//                 if (line != null)
//                     tot_line++;



//             } while (line != null && parse_file == true);


//             sr5.Close();



//             string rec_type;

//             //------------------------------------------
//             // conteggio dimensione file HEX in byte
//             //------------------------------------------
//             //UInt32 num_line = 0;
//             //UInt32 nByte = 0;
//             string num_byte = "";
//             string st_addressL = "";
//             string st_addressH = "";
//             UInt32 AddrL = 0;
//             UInt32 AddrH = 0;
//             UInt32 CurrentAddress = 0;
//             UInt32 EntryPointAddress = 0;
//             UInt32 EntryPointAddressH = 0;
//             UInt32 EntryPointAddressL = 0;
//             UInt32 CurrentAddressOld = 0;
//             UInt32 nByte = 0;
//             UInt32 nByteOld = 0;
//             UInt32 TotByte = 0;
//             num_line = 0;

//             do
//             {
//                 // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
//                 line = sr2.ReadLine();
//                 if (line == null)
//                     break;
//                 // estraggo il tipo di record
//                 rec_type = line.Substring(7, 2);
//                 num_byte = line.Substring(1, 2);
//                 switch (rec_type)
//                 {
//                     case "00":
//                         nByte += HexToDWord(num_byte);
//                         // estraggo l'address
                        
//                         st_addressL = line.Substring(3, 4);
//                         AddrL = HexToDWord(st_addressL);
//                         CurrentAddress = AddrL + (AddrH << 16);
                        

//                         break;
//                     case "04":
//                         // address high
                        
//                         st_addressH = line.Substring(9, 4);
//                         AddrH = HexToDWord(st_addressH);
                        
//                         break;
//                     case "05":
//                         // entry point
//                         EntryPointAddressH = HexToDWord(line.Substring(9,4));
//                         EntryPointAddressL = HexToDWord(line.Substring(13,4));
//                         EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16); 
//                         break;
//                     case "01":
//                         // end of file
//                         break;
//                     default:
//                         //st_addressH = line.Substring(9, 4);

//                         break;

//                 }

//                 num_line++;

//             } while (true);

//             sr2.Close();

//             TotByte = nByte;
//             tot_line = num_line;
//             SizeHEXFile = TotByte;
//             tot_line_hex = num_line;




//             //------------------------------------------
//             // conteggio dimensione file DSP in byte
//             //------------------------------------------
//             //UInt32 num_line = 0;
//             //UInt32 nByte = 0;
//             num_byte = "";
//             st_addressL = "";
//             st_addressH = "";
//             AddrL = 0;
//             AddrH = 0;
//             CurrentAddress = 0;
//             EntryPointAddress = 0;
//             EntryPointAddressH = 0;
//             EntryPointAddressL = 0;
//             CurrentAddressOld = 0;
//             nByte = 0;
//             nByteOld = 0;
//             TotByte = 0;
//             num_line = 0;

//             do
//             {
//                 // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
//                 line = sr6.ReadLine();
//                 if (line == null)
//                     break;
//                 // estraggo il tipo di record
//                 rec_type = line.Substring(7, 2);
//                 num_byte = line.Substring(1, 2);
//                 switch (rec_type)
//                 {
//                     case "00":
//                         nByte += HexToDWord(num_byte);
//                         // estraggo l'address

//                         st_addressL = line.Substring(3, 4);
//                         AddrL = HexToDWord(st_addressL);
//                         CurrentAddress = AddrL + (AddrH << 16);


//                         break;
//                     case "04":
//                         // address high

//                         st_addressH = line.Substring(9, 4);
//                         AddrH = HexToDWord(st_addressH);

//                         break;
//                     case "05":
//                         // entry point
//                         EntryPointAddressH = HexToDWord(line.Substring(9, 4));
//                         EntryPointAddressL = HexToDWord(line.Substring(13, 4));
//                         EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
//                         break;
//                     case "01":
//                         // end of file
//                         break;
//                     default:
//                         //st_addressH = line.Substring(9, 4);

//                         break;

//                 }

//                 num_line++;

//             } while (true);

//             sr6.Close();

//             TotByte = nByte;
//             tot_line = num_line;
//             SizeDSPFile = TotByte;
//             tot_line_dsp = num_line;

//             SizeTotalFile = SizeHEXFile + SizeDSPFile;


//             num_line = 0;
//             bResult = true;
//             Status = END_SECTION;

//             Progress = OldProgress = 0;

//             lblBurnerVersion.ForeColor = Color.Blue;


//             serialPort1.BaudRate = GlobalVar.Baud;

//             if (serialPort1.IsOpen == true)
//             {
//                 serialPort1.DtrEnable = false;
//                 serialPort1.Close();
//             }


//             serialPort1.PortName = GlobalVar.strCOM;
//             //serialPort1.StopBits = StopBits.One;
//             serialPort1.StopBits = StopBits.Two;

//             // 485 a 38400
//             serialPort1.BaudRate = 115200;

//             //serialPort1.BaudRate = GlobalVar.Baud;


//             serialPort1.DataBits = 8;
//             //serialPort1.Parity = Parity.Even;
//             serialPort1.Parity = Parity.None;

//             serialPort1.Open();
// //            serialPort1.ReadTimeout = 20000;
//             serialPort1.ReadTimeout = 400;

//             lblComSetting.ForeColor = Color.Blue;
//             lblComSetting.Text = " COM Setting: " + serialPort1.PortName.ToString() + " " + GlobalVar.Baud.ToString() + ", " + serialPort1.Parity.ToString() + ", " + serialPort1.DataBits.ToString() + ", " + serialPort1.StopBits.ToString();
//             lblComSetting.Visible = true;

//             lblBurnerVersion.Visible = true;


            

//             res = -1;
//             do
//             {
//                 RxBuffer = SendCommand(CMD_VERSION, "00");
//                 timeout_counter++;
//                 res = VerifyProt(RxBuffer);


//             } while (!(res == 0));

//             if (RxBuffer.Contains("NEPTUNE BOOTLOADER"))
//             {
//                 lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));
//                 DisplayIncrementalMessage("Connection Established with BootManager...\n");
//                 richTextBox1.Refresh();
//                 AppPresent = 0;

//                 int[] ver = getVersion(lblBurnerVersion.Text);
                
//                 if (IsVersionMinorOf(ver,1,0,6))
//                 {
//                     bootloader_area_code = false;
//                 }
//                 else
//                 {
//                     bootloader_area_code = true;
//                 }

//             }
//             else
//             {
//                 MessageBox.Show("Fw Application not allowed for fw upgrade!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                 lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));
//                 StartBtn.Enabled = true;
//                 StartBtn.Text = "Upgrade Fw";

//                 serialPort1.Close();

//             }



//             if (AppPresent == 1)
//             {


//                 //RxBuffer = SendCommand(CMD_START_UPDATE, "00");
//                 //res = VerifyProt(RxBuffer);




//                 // resetto il driver
//                 // reset del driver
//                 DisplayIncrementalMessage("Resetting driver...\n");
//                 richTextBox1.Refresh();
//                 //serialPort1.Write("@00WJ0000A5A55D*\r");
//                 // lo start update resetta anche il driver
//                 RxBuffer = SendCommand(CMD_START_UPDATE_STM32, "00");

//                 DisplayIncrementalMessage("Waiting to connect....\n");
//                 System.Threading.Thread.Sleep(8000);
//                 timeout_counter = 0;
//                 res = -1;
//                 do
//                 {
//                     RxBuffer = SendCommand(CMD_VERSION, "00");
//                     timeout_counter++;
//                     res = VerifyProt(RxBuffer);
//                     if (timeout_counter > 30)
//                     {
//                         MessageBox.Show("Device not responding to CMD_VERSION request! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                         StartBtn.Enabled = true;
//                         StartBtn.Text = "Upgrade Fw";

//                         serialPort1.Close();
//                         return;

//                     }
//                     //if (RxBuffer.Contains("WJ") )
//                     if (!RxBuffer.Contains("BOOTLOADER CORTEX") && !RxBuffer.Contains("BOOTLOADER COWFAN") && !RxBuffer.Contains("BOOTLOADER AGV CORTEX"))
//                     {
//                         // ok, ho trovato il bootloader
//                         res = 0;
//                     }

//                 } while (!(res == 0));

//                 if (RxBuffer.Contains("BOOTLOADER CORTEX") || RxBuffer.Contains("BOOTLOADER F3") )
//                 {
//                     lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));
//                     DisplayIncrementalMessage("Connection Established with BootManager...\n");
//                     richTextBox1.Refresh();
//                     AppPresent = 0;

//                     // questo start update fa uscire il bootloader dalla WaitforStartUpdate().......e setta la seriale al nuovo baud rate
//                     timeout_counter = 0;
//                     res = -1;
//                     do
//                     {
//                         RxBuffer = SendCommand(CMD_START_UPDATE_STM32, "00");
//                         res = VerifyProt(RxBuffer);
//                         if (timeout_counter > 30)
//                         {
//                             MessageBox.Show("Device not responding to CMD_START_UPDATE request! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";

//                             serialPort1.Close();
//                             return;

//                         }


//                     } while (!(res == 0));


                    


//                 }
//                 else
//                 {
//                     MessageBox.Show("Resseting procedure failed! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";

//                     serialPort1.Close();
//                     return;
//                 }
                

//             }
//             else
//             {



//                 //-----------------------------------------------------------------
//                 //-----------------------------------------------------------------
//                 //-----------------------------------------------------------------
//                 //-----------------------------------------------------------------
//                 //goto upgrade_hex_end;
//                 //-----------------------------------------------------------------
//                 //-----------------------------------------------------------------
//                 //-----------------------------------------------------------------
//                 //-----------------------------------------------------------------


//                 int[] version = getVersion(lblBurnerVersion.Text);

//                 if (IsVersionMinorOf(version, 1, 0, 6))
//                 {
//                 }
//                 else
//                 {
//                     /*
//                     if (number_version > 105)
//                     {
//                         // programmo il size totale
//                         RxBuffer = SendCommand(CMD_SET_HEX_TOTAL_SIZE, "00");
//                         res = VerifyProt(RxBuffer);
//                     }
//                      * */
//                     // qui siamo dalla 106 compresa in su
//                     // programmo il size totale
//                     RxBuffer = SendCommand(CMD_SET_HEX_TOTAL_SIZE, "00");
//                     res = VerifyProt(RxBuffer);


//                 }
                
 



//                 timeout_counter = 0;
//                 res = -1;
//                 do
//                 {
//                     RxBuffer = SendCommand(CMD_START_UPDATE_STM32, "00");
//                     res = VerifyProt(RxBuffer);
//                     if (timeout_counter > 30)
//                     {
//                         MessageBox.Show("Device not responding! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                         StartBtn.Enabled = true;
//                         StartBtn.Text = "Upgrade Fw";

//                         serialPort1.Close();
//                         return;

//                     }


//                 } while (!(res == 0));
//             }















//             DisplayIncrementalMessage("Starting Upgrade process...");
//             richTextBox1.Refresh();



//             num_line = 0;
//             bResult = true;
//             Status = END_SECTION;

//             Progress = OldProgress = 0;

//             /*
//                         //RxBuffer = SendCommand(CMD_VERSION, "00");
//                         RxBuffer = SendCommand(CMD_VERSION, "00");
//                         lblBurnerVersion.Visible = true;
//                         lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));


//                         // inviamo il comando di start...
//                         InputLanguage = "Waiting to connect....";
//                         richTextBox1.Text = InputLanguage;
//              * 
//              */
//             /*
//             res = -1;
//             do
//             {
//                 RxBuffer = SendCommand(CMD_START_UPDATE, "00");
//                 res = VerifyProt(RxBuffer);

//             } while (!(res == 0));

//             */
//             DisplayIncrementalMessage("started!\n");



//             lblComSetting.Text = " COM Setting: " + serialPort1.PortName.ToString() + " " + GlobalVar.Baud.ToString() + ", " + serialPort1.Parity.ToString() + ", " + serialPort1.DataBits.ToString() + ", " + serialPort1.StopBits.ToString();

//             lblComSetting.Visible = true;




//         parse_file:

//             //--------------------------------------------
//             //--------------------------------------------
//             //--------------------------------------------
//             //goto skip_erase;
//             //--------------------------------------------
//             //--------------------------------------------
//             //--------------------------------------------

//             //-------------------------------------------------
//             //  ERASE FLASH
//             //------------------------------------------------- 



//             if (checkBox3.Checked == false)
//             {
//                 DisplayIncrementalMessage("Erase skipped....");
//                 lblFase2.Text = "Erase skipped....";
//                 goto skip_erase;
//             }


//             DisplayIncrementalMessage("Erasing sector 16.....");
//             lblFase2.Text = "Erasing sector 16...";
//             this.Refresh();

//             System.Threading.Thread.Sleep(200);

//             //----------------------------------------------
//             // ERASE settori da 16 a 252
//             //----------------------------------------------
//             // imposto il settore su cui fare l'erase
//             // NB!!!! Non importano i settori, sul bootloader e' un comando unico
//             UInt16 SectorCurrent = 0;
//             for (SectorCurrent = 0; SectorCurrent < 1; SectorCurrent++)
//             {
//                 SectorToErase = (UInt16)(SectorCurrent);

//                 RxBuffer = SendCommand(CMD_UPDATE_ERASE_STM32, "00");

//                 if (RxBuffer == "")
//                 {
//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//                 else if (RxBuffer.Substring(0, 7) == "@00UE00")
//                 {
//                     res = 0;
//                 }
//                 else if (RxBuffer.Substring(0, 7) == "@00UE40")
//                 {
//                     MessageBox.Show("Erase error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//                 else
//                 {
//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;

//                 }
//                 progressBarFlashExt.Value = SectorToErase;
//                 DisplayIncrementalMessage("erased!\n");
//                 DisplayIncrementalMessage("Erasing sector " + SectorToErase.ToString() + "...");
//                 lblFase2.Text = "Erasing sector " + SectorToErase.ToString() + "...";
//                 this.Refresh();
//                 System.Threading.Thread.Sleep(200);
//                 this.Refresh();
//             }


//             DisplayIncrementalMessage("erased!\n");
//             DisplayIncrementalMessage("Erase sector successful!\n");
//             lblFase2.ForeColor = Color.Green;
//             lblFase2.Text = "Flash sector erased..";


//         skip_erase:
//             //--------------------------------------------
//             //--------------------------------------------
//             //--------------------------------------------
//             serialPort1.ReadTimeout = GlobalVar.Read_Timeout;
//             //goto skip_program;
//             //--------------------------------------------
//             //--------------------------------------------
//             //--------------------------------------------

//         int Current_size = 0;
//             //-------------------------------------------------
//             //  PROGRAM FLASH
//             //-------------------------------------------------

//             lblFase3.ForeColor = Color.Blue;


//             if (checkBox4.Checked == false)
//             {
//                 DisplayIncrementalMessage("Program skipped....");
//                 lblFase2.Text = "Program skipped....";
//                 goto skip_program;
//             }



//             lblFase3.Text = "Flash programming....";
//             DisplayIncrementalMessage("Programming flash sector...!\n");
//             this.Refresh();

//             DisplayIncrementalMessage("Reopening com port...!\n");
//             this.Refresh();
//             serialPort1.ReadTimeout = GlobalVar.Read_Timeout;
//             //serialPort1.ReadTimeout = 50;
//             serialPort1.ReadTimeout = 300;

//             serialPort1.Close();
//             serialPort1.Open();

//             System.Threading.Thread.Sleep(3000);

//             OldProgress = 0;

//             Progress2 = 0;

//             line_to_debug = 4;

//             //num_byte = "";
//             st_addressL = "";
//             st_addressH = "";
//             AddrL = 0;
//             AddrH = 0;
//             CurrentAddress = 0;
//             EntryPointAddress = 0;
//             EntryPointAddressH = 0;
//             EntryPointAddressL = 0;
//             nByte = 0;
//             num_line = 0;
//             AppRetryCounter = 0;
//             do
//             {
//                 // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
//                 line = sr3.ReadLine();
//                 if (line == null)
//                     break;
//                 // estraggo il tipo di record
//                 rec_type = line.Substring(7, 2);
//                 num_byte = line.Substring(1, 2);

//                 if (num_line == 5634)
//                 {
//                     Progress2 = 1;
//                 }


//                 //SetText(textBox1, num_line.ToString());

//                 switch (rec_type)
//                 {
//                     case "00":
//                         nByte = HexToDWord(num_byte) * 2;
//                         // estraggo l'address

//                         st_addressL = line.Substring(3, 4);
//                         AddrL = HexToDWord(st_addressL);
//                         CurrentAddress = AddrL + (AddrH << 16);
//                         // estraggo la stringa comprtensiva dell'address
//                         st = line.Substring(3, 4) + line.Substring(9, (int)nByte);
//                         //st = +line.Substring(9, (int)nByte);

//                         if (CurrentAddress == 0x8026A40)
//                         {
//                             Progress2 = 1;
//                         }

//                         // vediamo se ci sono "salti di adrress nel file HEX
//                         if (CurrentAddress - CurrentAddressOld != nByteOld && (checkBox6.Checked == true))
//                         {
//                             //// inviamo una memorizzazione del blocco corrente
//                             RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER_STM32, "00");
//                             if (RxBuffer != "")
//                             {
//                                 if (RxBuffer.Substring(0, 7) != "@00UU00")
//                                 {
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                                     StartBtn.Enabled = true;
//                                     StartBtn.Text = "Upgrade Fw";
//                                     serialPort1.Close();
//                                     return;
//                                 }
//                             }
//                             else
//                             {
//                                 // errore timeout
//                                 // errore timeout
//                                 MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                             Current_size = 0;
//                         }

//                         Current_size += (int)nByte/2;
//                         if (Current_size >= 2048)
//                         {
// //                            Current_size -= 2048;
//                             Current_size = 0;
//                         }
// retry_send_command1:
//                         WrDataCounter++;
//                         if (WrDataCounter == 67)
//                         {
//                             res = 0;
//                         }

//                         RxBuffer = SendData(st, "00");
//                         if (RxBuffer != "" && RxBuffer.Length >= 7)
//                         {
//                             if (RxBuffer.Substring(0, 7) == "@00UD00")
//                             {
//                                 res = 0;
//                                 AppRetryCounter = 0;
//                             }
//                             else if (RxBuffer.Substring(0, 6) == "@00UD1")
//                             {
//                                 ErrorCounter++;
//                                 lblErrCounter.Text = ErrorCounter.ToString();
//                                 if (RxBuffer == "")
//                                 {
//                                     // errore di timeout
//                                     DisplayIncrementalMessage(" 00 timeout error!\n");
//                                     this.Refresh();
//                                 }
//                                 else
//                                 {
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("00 other:" + RxBuffer + "\n");
//                                     this.Refresh();
//                                 }
//                                 if (AppRetryCounter < GlobalVar.Retry)
//                                 {

//                                     AppRetryCounter++;
//                                     goto retry_send_command1;
//                                 }


//                                 MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                         }
//                         else
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (RxBuffer == "")
//                             {
//                                 // errore di timeout
//                                 DisplayIncrementalMessage(" 00-2 timeout error!\n");
//                                 this.Refresh();
//                             }
//                             else
//                             {
//                                 // errore di CRC o altro
//                                 DisplayIncrementalMessage("00-2 other:" + RxBuffer + "\n");
//                                 this.Refresh();
//                             }
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_send_command1;
//                             }

//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                         }


//                         CurrentAddressOld = CurrentAddress;
//                         nByteOld = nByte / 2;

//                         break;
//                     case "04":
//                         // address high

//                         if ((checkBox6.Checked == true))
//                         {
//                             //// inviamo una memorizzazione del blocco corrente
//                             RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER_STM32, "00");
//                             if (RxBuffer != "")
//                             {
//                                 if (RxBuffer.Substring(0, 7) != "@00UU00")
//                                 {
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                                     st = RxBuffer.Substring(0, 7);
//                                     StartBtn.Enabled = true;
//                                     StartBtn.Text = "Upgrade Fw";
//                                     serialPort1.Close();
//                                     return;
//                                 }
//                             }
//                             else
//                             {
//                                 // errore timeout
//                                 MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                         }
//                         Current_size = 0;


//                         st_addressH = line.Substring(9, 4);
//                         AddrH = HexToDWord(st_addressH);
//                         AddressH = (UInt16)AddrH;
// retry_send_command2:
//                         RxBuffer = SendCommand(CMD_UPDATE_ADDRESS_HIGH_STM32, "00");
//                         if (RxBuffer != "")
//                         {
//                             /*
//                             if (RxBuffer.Substring(0, 7) == "@00UA00")
//                             {
//                                 res = 0;
//                                 AppRetryCounter = 0;

//                                 RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER, "00");
//                                 if (RxBuffer == "")
//                                 {
//                                     // errore di timeout
//                                     DisplayIncrementalMessage(" 04 timeout error!\n");
//                                     if (AppRetryCounter < MaxAppRetry)
//                                     {

//                                         AppRetryCounter++;
//                                         goto retry_send_command2;
//                                     }
//                                 }
//                                 else if (RxBuffer.Substring(0, 7) == "@00UU40")
//                                 {
//                                     DisplayIncrementalMessage("04 other:" + RxBuffer + "\n");
//                                     if (AppRetryCounter < MaxAppRetry)
//                                     {

//                                         AppRetryCounter++;
//                                         goto retry_send_command2;
//                                     }
//                                 }
                            
//                             }
//                             */
//                             if (RxBuffer.Substring(0, 7) == "@00UG40")
//                             {
//                                 ErrorCounter++;
//                                 lblErrCounter.Text = ErrorCounter.ToString();
//                                 if (RxBuffer == "")
//                                 {
//                                     // errore di timeout
//                                     DisplayIncrementalMessage(" 04 timeout error!\n");
//                                 }
//                                 else
//                                 {
//                                     // errore di CRC o altro
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("04 other:" + RxBuffer + "\n");
//                                 }
//                                 if (AppRetryCounter < GlobalVar.Retry)
//                                 {

//                                     AppRetryCounter++;
//                                     goto retry_send_command2;
//                                 }

//                                 MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                             else
//                             {

//                             }
//                         }
//                         else
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (RxBuffer == "")
//                             {
//                                 // errore di timeout
//                                 DisplayIncrementalMessage(" 04-2 timeout error!\n");
//                             }
//                             else
//                             {
//                                 // errore di CRC o altro
//                                 DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                             }
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_send_command2;
//                             }

//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                         }




//                         break;
//                     case "05":
//                         // entry point
//                         EntryPointAddressH = HexToDWord(line.Substring(9, 4));
//                         EntryPointAddressL = HexToDWord(line.Substring(13, 4));
//                         EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
//                         break;
//                     case "01":
//                         // end of file
//                         break;
//                     default:
//                         //st_addressH = line.Substring(9, 4);

//                         break;

//                 }
//                 if (num_line == 29)
//                 {
//                     Progress2 = 1;
//                 }
//                 num_line++;
//                 /*
//                 if (line_to_debug == num_line)
//                 {
//                     goto end_program;
//                 }
//                 */
//                 //System.Threading.Thread.Sleep(200);
//                 Progress2 = ((int)num_line * (int)100) / (int)tot_line_hex;
//                 if (Progress2 != OldProgress)
//                 {
//                     OldProgress = Progress2;
//                     if (Progress2 > 100)
//                         Progress2 = 100;
//                     progressBarFlashInt.Value = Progress2;
//                     lblFase3.Text = "Flash programming...." + Progress2.ToString() + " %";
//                     this.Refresh();
//                 }

//             } while (true);
//             if ((checkBox6.Checked == true))
//             {
//                 RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER_STM32, "00");


//                 if (RxBuffer != "")
//                 {
//                     if (RxBuffer.Substring(0, 7) != "@00UZ00")
//                     {
//                         // errore di CRC o altro
//                         DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                         StartBtn.Enabled = true;
//                         StartBtn.Text = "Upgrade Fw";
//                         if (RxBuffer.Substring(0, 7) == "@00UU16")
//                         {
//                             MessageBox.Show("Area Code matching error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                         }
//                         serialPort1.Close();
//                         return;
//                     }
//                 }
//                 else
//                 {

//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//             }

// end_program:
//             sr3.Close();



//             lblFase3.ForeColor = Color.Green;

//             progressBarFlashInt.Value = 100;

//             lblFase3.Text = "Flash programming....completed!";
//             DisplayIncrementalMessage("Flash programming....completed!\n");
//             this.Refresh();





// skip_program:





//             //-------------------------------------------------
//             //  VERIFY FLASH
//             //-------------------------------------------------

//             bool verify_ok = true;
//             bool done = false;


//             lblFase4.ForeColor = Color.Blue;

//             if (checkBox5.Checked == false)
//             {
//                 DisplayIncrementalMessage("Verify skipped....");
//                 lblFase2.Text = "Verify skipped....";
//                 goto skip_verify;
//             }
//             //------------------------------------------------------------------
//             //------------------------------------------------------------------
//             //------------------------------------------------------------------
//             //goto skip_verify;
//             //------------------------------------------------------------------
//             //------------------------------------------------------------------
//             //------------------------------------------------------------------


//             lblFase4.Text = "Flash verifying....";
//             DisplayIncrementalMessage("Flash verifying...");
//             this.Refresh();


//             System.Threading.Thread.Sleep(3000);



//             OldProgress = 0;

//             Progress2 = 0;

//             //num_byte = "";
//             st_addressL = "";
//             st_addressH = "";
//             AddrL = 0;
//             AddrH = 0;
//             CurrentAddress = 0;
//             EntryPointAddress = 0;
//             EntryPointAddressH = 0;
//             EntryPointAddressL = 0;
//             nByte = 0;
//             num_line = 0;

//             stAddress = "";
//             stByteToRead = "";
//             stCompare = "";
//             stRead = "";
//             done = false;

//             AppRetryCounter = 0;

//             verify_ok = true;

//             do
//             {
//                 // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
//                 line = sr4.ReadLine();
//                 if (line == null)
//                     break;
//                 // estraggo il tipo di record
//                 rec_type = line.Substring(7, 2);
//                 num_byte = line.Substring(1, 2);
//                 switch (rec_type)
//                 {
//                     case "00":
//                         nByte = HexToDWord(num_byte)*2;
//                         // estraggo l'address

//                         st_addressL = line.Substring(3, 4);
//                         AddrL = HexToDWord(st_addressL);
//                         CurrentAddress = AddrL + (AddrH << 16);
//                         // estraggo la stringa priva dell'address
//                         stCompare = line.Substring(9, (int)nByte);
                        



//                         stAddress = DWordToHexString(CurrentAddress);
//                         nByte = HexToDWord(num_byte);
//                         stByteToRead = WordToHexString((UInt16)nByte);

//                 retry_read_data:
//                         RxBuffer = ReadData(stAddress, stByteToRead);
//                         if (RxBuffer == "")
//                         {

//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_read_data;
//                             }
//                             MessageBox.Show("Communication timeout! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             verify_ok = false;
//                             done = true;

//                         } 
//                         else if (RxBuffer.Substring(0, 7) == "@00UR00")
//                         {
//                             res = 0;
//                             stRead = RxBuffer.Substring(7, (int)nByte * 2);
//                             if (stRead != stCompare)
//                             {
//                                 if (AppRetryCounter < GlobalVar.Retry)
//                                 {

//                                     System.Threading.Thread.Sleep(30);
//                                     AppRetryCounter++;
//                                     goto retry_read_data;
//                                 }

//                                 MessageBox.Show("Verify compare error! Firmware upgrade failed! READ = " + stRead + " EXPECTED = " + stCompare + " ADDRESS = 0x" + stAddress, "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 verify_ok = false;
//                                 done = true;

//                             }
//                             else
//                             {
//                                 AppRetryCounter = 0;
//                             }

//                         }
//                         else if (RxBuffer.Substring(0, 7) == "@00UR40")
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_read_data;
//                             }
//                             MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             /*
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                             */
//                             verify_ok = false;
//                             done = true;
//                         }
//                         else
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (RxBuffer == "")
//                             {
//                                 // errore di timeout
//                             }
//                             else
//                             {
//                                 // errore di CRC o altro
//                             }
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_read_data;
//                             }

//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             /*
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                              * */
//                             verify_ok = false;
//                             done = true;

//                         }


//                         break;
//                     case "04":
//                         // address high

//                         st_addressH = line.Substring(9, 4);
//                         AddrH = HexToDWord(st_addressH);
//                         AddressH = (UInt16)AddrH;
//                         /*
//                         RxBuffer = SendCommand(CMD_UPDATE_ADDRESS, "00");

//                         if (RxBuffer.Substring(0, 7) == "@00UA00")
//                         {
//                             res = 0;
//                         }
//                         else if (RxBuffer.Substring(0, 7) == "@00UA40")
//                         {
//                             MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                         }
//                         else
//                         {
//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;

//                         }

//                         */

//                         break;
//                     case "05":
//                         // entry point
//                         EntryPointAddressH = HexToDWord(line.Substring(9, 4));
//                         EntryPointAddressL = HexToDWord(line.Substring(13, 4));
//                         EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
//                         break;
//                     case "01":
//                         // end of file
//                         break;
//                     default:
//                         //st_addressH = line.Substring(9, 4);

//                         break;



//                 }


//                 num_line++;
//                 /*
//                 if (line_to_debug == num_line)
//                 {
//                     goto end_verify;
//                 }

//                 */
//                 Progress2 = ((int)num_line * (int)100) / (int)tot_line_hex;
//                 if (Progress2 != OldProgress)
//                 {
//                     OldProgress = Progress2;
//                     progressBarVerify.Value = Progress2;
//                     lblFase4.Text = "Flash verifying...." + Progress2.ToString() + " %";
//                     this.Refresh();
//                 }

//             } while (!done);

//             sr4.Close();

// skip_verify:

//             end_verify:






//             progressBarVerify.Value = 100;

//             if (verify_ok == true)
//             {

//                 lblFase4.ForeColor = Color.Green;
//                 lblFase4.Text = "Flash verified successfully!";
//             }
//             else
//             {
//                 lblFase4.ForeColor = Color.Red;
//                 lblFase4.Text = "Flash verify failed!";
//             }

//             DisplayIncrementalMessage("completed!\n");
//             this.Refresh();





//             DisplayIncrementalMessage("Info sect programming...");
//             this.Refresh();
//             System.Threading.Thread.Sleep(2000);

//             //-------------------------------------------------
//             //  info sect programming
//             //-------------------------------------------------
//             if (verify_ok == true)
//             {
//                 RxBuffer = SendCommand(CMD_END_UPDATE_STM32, "0000");
//             }
//             else
//             {
//                 RxBuffer = SendCommand(CMD_END_UPDATE_STM32, "0001");
//                 DisplayIncrementalMessage("completed!\n");
//                 DisplayIncrementalMessage("Fw upgrade failed!\n");
//                 this.Refresh();
//                 goto upgrade_hex_end;
//             }
//             if (RxBuffer != "")
//             {
//                 if (RxBuffer.Substring(0, 7) == "@00UT00")
//                 {
//                     res = 0;
//                     //MessageBox.Show("Firmware Upgrade completed successfully!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Exclamation);


//                 }
//                 else if (RxBuffer.Substring(0, 7) == "@00UT40")
//                 {
//                     MessageBox.Show("RDP error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//                 else
//                 {
//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;

//                 }
//             }else
//             {

//                 MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                 StartBtn.Enabled = true;
//                 StartBtn.Text = "Upgrade Fw";
//                 serialPort1.Close();
//                 return;
//             }





//             DisplayIncrementalMessage("completed!\n");
//             DisplayIncrementalMessage("Fw upgrade completed succesfully!\n");
//             this.Refresh();


// upgrade_hex_end:




//             //---------------------------------------------------------------------
//             //
//             //      UPGRADE DSP TX
//             //
//             //---------------------------------------------------------------------

//             //-------------------------------------------------
//             //  START UPDATE DSP
//             //-------------------------------------------------
//             timeout_counter = 0;
//             res = -1;
//             do
//             {
//                 RxBuffer = SendCommand(CMD_START_UPDATE_DSP, "00");
//                 res = VerifyProt(RxBuffer);
//                 if (timeout_counter > 30)
//                 {
//                     MessageBox.Show("Device not responding! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";

//                     serialPort1.Close();
//                     return;

//                 }


//             } while (!(res == 0));


//             if (checkBox3.Checked == false)
//             {
//                 DisplayIncrementalMessage("Erase skipped....");
//                 lblFase2.Text = "Erase skipped....";
//                 goto skip_erase_dsp;
//             }

//             DisplayIncrementalMessage("Erasing DSP Flash.....");
//             lblFase4.Text = "Erasing Dsp FLASH...";
//             this.Refresh();

//             System.Threading.Thread.Sleep(200);
//             serialPort1.ReadTimeout = 3000;

//             //----------------------------------------------
//             // ERASE settori da 16 a 252
//             //----------------------------------------------
//             // imposto il settore su cui fare l'erase
//             // NB!!!! Non importano i settori, sul bootloader e' un comando unico
//             SectorCurrent = 0;
//             for (SectorCurrent = 0; SectorCurrent < 1; SectorCurrent++)
//             {
//                 SectorToErase = (UInt16)(SectorCurrent);

//                 RxBuffer = SendCommand(CMD_UPDATE_ERASE_DSP, "00");

//                 if (RxBuffer == "")
//                 {
//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//                 else if (RxBuffer.Substring(0, 7) == "@00UX00")
//                 {
//                     res = 0;
//                 }
//                 else if (RxBuffer.Substring(0, 7) == "@00UX40")
//                 {
//                     MessageBox.Show("Erase error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//                 else
//                 {
//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;

//                 }
//                 progressBarFlashExt.Value = SectorToErase;
//                 DisplayIncrementalMessage("erased!\n");
//                 DisplayIncrementalMessage("Erasing Dsp FLASH " + SectorToErase.ToString() + "...");
//                 lblFase4.Text = "Erasing sector " + SectorToErase.ToString() + "...";
//                 this.Refresh();
//                 System.Threading.Thread.Sleep(200);
//                 this.Refresh();
//             }


//             DisplayIncrementalMessage("erased!\n");
//             DisplayIncrementalMessage("Erase Dsp Flash successful!\n");
//             lblFase4.ForeColor = Color.Green;
//             lblFase4.Text = "Flash sector erased..";


// skip_erase_dsp:
//             Current_size = 0;
//             //-------------------------------------------------
//             //  PROGRAM DSP FLASH
//             //-------------------------------------------------

//             lblFase4.ForeColor = Color.Blue;
//             //serialPort1.ReadTimeout = 500;


//             if (checkBox4.Checked == false)
//             {
//                 DisplayIncrementalMessage("Program skipped....");
//                 lblFase4.Text = "Program skipped....";
//                 goto skip_program_dsp;
//             }



//             lblFase4.Text = "Flash programming....";
//             DisplayIncrementalMessage("Programming flash sector...!\n");
//             this.Refresh();

//             DisplayIncrementalMessage("Reopening com port...!\n");
//             this.Refresh();
//             serialPort1.ReadTimeout = GlobalVar.Read_Timeout;
//             //serialPort1.ReadTimeout = 50;
//             serialPort1.ReadTimeout = 300;

//             serialPort1.Close();
//             serialPort1.Open();

//             System.Threading.Thread.Sleep(3000);

//             OldProgress = 0;

//             Progress2 = 0;

//             line_to_debug = 4;

//             //num_byte = "";
//             st_addressL = "";
//             st_addressH = "";
//             AddrL = 0;
//             AddrH = 0;
//             CurrentAddress = 0;
//             EntryPointAddress = 0;
//             EntryPointAddressH = 0;
//             EntryPointAddressL = 0;
//             nByte = 0;
//             num_line = 0;
//             AppRetryCounter = 0;
//             do
//             {
//                 // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
//                 line = sr7.ReadLine();
//                 if (line == null)
//                     break;
//                 // estraggo il tipo di record
//                 rec_type = line.Substring(7, 2);
//                 num_byte = line.Substring(1, 2);

//                 if (num_line == 5464)
//                 {
//                     Progress2 = 1;
//                 }

//                 //SetText(textBox1, num_line.ToString());

//                 switch (rec_type)
//                 {
//                     case "00":
//                         nByte = HexToDWord(num_byte) * 2;
//                         // estraggo l'address

//                         st_addressL = line.Substring(3, 4);
//                         AddrL = HexToDWord(st_addressL);
//                         CurrentAddress = AddrL + (AddrH << 16);
//                         // estraggo la stringa comprtensiva dell'address
//                         st = line.Substring(3, 4) + line.Substring(9, (int)nByte);
//                         //st = +line.Substring(9, (int)nByte);

//                         // vediamo se ci sono "salti di adrress nel file HEX
//                         if (CurrentAddress - CurrentAddressOld != nByteOld && (checkBox6.Checked == true))
//                         {
//                             //// inviamo una memorizzazione del blocco corrente
//                             RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER_DSP, "00");
//                             if (RxBuffer != "")
//                             {
//                                 if (RxBuffer.Substring(0, 7) != "@00UZ00")
//                                 {
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                                     StartBtn.Enabled = true;
//                                     StartBtn.Text = "Upgrade Fw";
//                                     serialPort1.Close();
//                                     return;
//                                 }
//                             }
//                             else
//                             {
//                                 // errore timeout
//                                 // errore timeout
//                                 MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                             Current_size = 0;
//                         }

//                         Current_size += (int)nByte / 2;
//                     retry_send_command1:
//                         WrDataCounter++;
//                         if (Current_size >= 2048)
//                         {
//                             RxBuffer = SendDataDSP(st, "00");
//                             Current_size = 0;
//                         }else
//                         {
//                             RxBuffer = SendDataDSP(st, "00");

//                         }
//                         if (RxBuffer != "" && RxBuffer.Length >= 7)
//                         {
//                             if (RxBuffer.Substring(0, 7) == "@00UY00")
//                             {
//                                 res = 0;
//                                 AppRetryCounter = 0;
//                             }
//                             else if (RxBuffer.Substring(0, 6) == "@00UY1")
//                             {
//                                 ErrorCounter++;
//                                 lblErrCounter.Text = ErrorCounter.ToString();
//                                 if (RxBuffer == "")
//                                 {
//                                     // errore di timeout
//                                     DisplayIncrementalMessage(" 00 timeout error!\n");
//                                     this.Refresh();
//                                 }
//                                 else
//                                 {
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("00 other:" + RxBuffer + "\n");
//                                     this.Refresh();
//                                 }
//                                 if (AppRetryCounter < GlobalVar.Retry)
//                                 {

//                                     AppRetryCounter++;
//                                     goto retry_send_command1;
//                                 }


//                                 MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                         }
//                         else
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (RxBuffer == "")
//                             {
//                                 // errore di timeout
//                                 DisplayIncrementalMessage(" 00-2 timeout error!\n");
//                                 this.Refresh();
//                             }
//                             else
//                             {
//                                 // errore di CRC o altro
//                                 DisplayIncrementalMessage("00-2 other:" + RxBuffer + "\n");
//                                 this.Refresh();
//                             }
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_send_command1;
//                             }

//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                         }
//                         CurrentAddressOld = CurrentAddress;
//                         nByteOld = nByte / 2;

//                         break;
//                     case "04":
//                         // address high

//                         if ((checkBox6.Checked == true))
//                         {
//                             //// inviamo una memorizzazione del blocco corrente
//                             RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER_DSP, "00");
//                             if (RxBuffer != "")
//                             {
//                                 if (RxBuffer.Substring(0, 7) != "@00UZ00")
//                                 {
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                                     st = RxBuffer.Substring(0, 7);
//                                     StartBtn.Enabled = true;
//                                     StartBtn.Text = "Upgrade Fw";
//                                     serialPort1.Close();
//                                     return;
//                                 }
//                             }
//                             else
//                             {
//                                 // errore timeout
//                                 MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                         }
//                         Current_size = 0;


//                         st_addressH = line.Substring(9, 4);
//                         AddrH = HexToDWord(st_addressH);
//                         AddressH = (UInt16)AddrH;
//                     retry_send_command2:
//                         RxBuffer = SendCommand(CMD_UPDATE_ADDRESS_HIGH_DSP, "00");
//                         if (RxBuffer != "")
//                         {
//                             /*
//                             if (RxBuffer.Substring(0, 7) == "@00UA00")
//                             {
//                                 res = 0;
//                                 AppRetryCounter = 0;

//                                 RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER, "00");
//                                 if (RxBuffer == "")
//                                 {
//                                     // errore di timeout
//                                     DisplayIncrementalMessage(" 04 timeout error!\n");
//                                     if (AppRetryCounter < MaxAppRetry)
//                                     {

//                                         AppRetryCounter++;
//                                         goto retry_send_command2;
//                                     }
//                                 }
//                                 else if (RxBuffer.Substring(0, 7) == "@00UU40")
//                                 {
//                                     DisplayIncrementalMessage("04 other:" + RxBuffer + "\n");
//                                     if (AppRetryCounter < MaxAppRetry)
//                                     {

//                                         AppRetryCounter++;
//                                         goto retry_send_command2;
//                                     }
//                                 }
                            
//                             }
//                             */
//                             if (RxBuffer.Substring(0, 7) == "@00UG40")
//                             {
//                                 ErrorCounter++;
//                                 lblErrCounter.Text = ErrorCounter.ToString();
//                                 if (RxBuffer == "")
//                                 {
//                                     // errore di timeout
//                                     DisplayIncrementalMessage(" 04 timeout error!\n");
//                                 }
//                                 else
//                                 {
//                                     // errore di CRC o altro
//                                     // errore di CRC o altro
//                                     DisplayIncrementalMessage("04 other:" + RxBuffer + "\n");
//                                 }
//                                 if (AppRetryCounter < GlobalVar.Retry)
//                                 {

//                                     AppRetryCounter++;
//                                     goto retry_send_command2;
//                                 }

//                                 MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 StartBtn.Enabled = true;
//                                 StartBtn.Text = "Upgrade Fw";
//                                 serialPort1.Close();
//                                 return;
//                             }
//                             else
//                             {

//                             }
//                         }
//                         else
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (RxBuffer == "")
//                             {
//                                 // errore di timeout
//                                 DisplayIncrementalMessage(" 04-2 timeout error!\n");
//                             }
//                             else
//                             {
//                                 // errore di CRC o altro
//                                 DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                             }
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_send_command2;
//                             }

//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                         }




//                         break;
//                     case "05":
//                         // entry point
//                         EntryPointAddressH = HexToDWord(line.Substring(9, 4));
//                         EntryPointAddressL = HexToDWord(line.Substring(13, 4));
//                         EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
//                         break;
//                     case "01":
//                         // end of file
//                         break;
//                     default:
//                         //st_addressH = line.Substring(9, 4);

//                         break;

//                 }
//                 if (num_line == 29)
//                 {
//                     Progress2 = 1;
//                 }
//                 num_line++;
//                 //System.Threading.Thread.Sleep(200);
//                 Progress2 = ((int)num_line * (int)100) / (int)tot_line_dsp;
//                 if (Progress2 != OldProgress)
//                 {
//                     OldProgress = Progress2;
//                     if (Progress2 > 100)
//                         Progress2 = 100;
//                     progressBarFlashInt.Value = Progress2;
//                     lblFase3.Text = "Flash programming...." + Progress2.ToString() + " %";
//                     this.Refresh();
//                 }

//             } while (true);
//             if ((checkBox6.Checked == true))
//             {
//                 RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER_DSP, "00");


//                 if (RxBuffer != "")
//                 {
//                     if (RxBuffer.Substring(0, 7) != "@00UZ00")
//                     {
//                         // errore di CRC o altro
//                         DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
//                         StartBtn.Enabled = true;
//                         StartBtn.Text = "Upgrade Fw";
//                         serialPort1.Close();
//                         return;
//                     }
//                 }
//                 else
//                 {

//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//             }

//         end_dsp_program:
//             sr7.Close();

//         skip_program_dsp:

//             lblFase4.ForeColor = Color.Green;

//             progressBarVerify.Value = 100;

//             lblFase4.Text = "Flash programming....completed!";
//             DisplayIncrementalMessage("Flash programming....completed!\n");
//             this.Refresh();


//             if (checkBox5.Checked == false)
//             {
//                 DisplayIncrementalMessage("DSP Verify skipped....");
//                 lblFase2.Text = "DSP Verify skipped....";
//                 verify_ok = true;
//                 goto skip_verify_dsp;
//             }



//             lblFase4.Text = "Flash DSP verifying....";
//             DisplayIncrementalMessage("Flash DSP verifying...");
//             this.Refresh();


//             System.Threading.Thread.Sleep(3000);



//             OldProgress = 0;

//             Progress2 = 0;

//             //num_byte = "";
//             st_addressL = "";
//             st_addressH = "";
//             AddrL = 0;
//             AddrH = 0;
//             CurrentAddress = 0;
//             EntryPointAddress = 0;
//             EntryPointAddressH = 0;
//             EntryPointAddressL = 0;
//             nByte = 0;
//             num_line = 0;

//             stAddress = "";
//             stByteToRead = "";
//             stCompare = "";
//             stRead = "";
//             done = false;

//             AppRetryCounter = 0;

//             verify_ok = true;

//             do
//             {
//                 // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
//                 line = sr8.ReadLine();
//                 if (line == null)
//                     break;
//                 // estraggo il tipo di record
//                 rec_type = line.Substring(7, 2);
//                 num_byte = line.Substring(1, 2);
//                 switch (rec_type)
//                 {
//                     case "00":
//                         nByte = HexToDWord(num_byte) * 2;
//                         // estraggo l'address

//                         st_addressL = line.Substring(3, 4);
//                         AddrL = HexToDWord(st_addressL);
//                         CurrentAddress = AddrL + (AddrH << 16);
//                         // estraggo la stringa priva dell'address
//                         stCompare = line.Substring(9, (int)nByte);




//                         stAddress = DWordToHexString(CurrentAddress);
//                         nByte = HexToDWord(num_byte);
//                         stByteToRead = WordToHexString((UInt16)nByte);

//                     retry_read_dsp_data:
//                         RxBuffer = ReadDataDSP(stAddress, stByteToRead);
//                         if (RxBuffer == "")
//                         {

//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_read_dsp_data;
//                             }
//                             MessageBox.Show("Communication timeout! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             verify_ok = false;
//                             done = true;

//                         }
//                         else if (RxBuffer.Substring(0, 7) == "@00UK00")
//                         {
//                             res = 0;
//                             stRead = RxBuffer.Substring(7, (int)nByte * 2);
//                             if (stRead != stCompare)
//                             {
//                                 if (AppRetryCounter < GlobalVar.Retry)
//                                 {

//                                     System.Threading.Thread.Sleep(30);
//                                     AppRetryCounter++;
//                                     goto retry_read_dsp_data;
//                                 }

//                                 MessageBox.Show("Verify compare error! Firmware upgrade failed! READ = " + stRead + " EXPECTED = " + stCompare + " ADDRESS = 0x" + stAddress, "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                                 verify_ok = false;
//                                 done = true;

//                             }
//                             else
//                             {
//                                 AppRetryCounter = 0;
//                             }

//                         }
//                         else if (RxBuffer.Substring(0, 7) == "@00UK40")
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_read_dsp_data;
//                             }
//                             MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             /*
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                             */
//                             verify_ok = false;
//                             done = true;
//                         }
//                         else
//                         {
//                             ErrorCounter++;
//                             lblErrCounter.Text = ErrorCounter.ToString();
//                             if (RxBuffer == "")
//                             {
//                                 // errore di timeout
//                             }
//                             else
//                             {
//                                 // errore di CRC o altro
//                             }
//                             if (AppRetryCounter < GlobalVar.Retry)
//                             {

//                                 AppRetryCounter++;
//                                 goto retry_read_dsp_data;
//                             }

//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             /*
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                              * */
//                             verify_ok = false;
//                             done = true;

//                         }


//                         break;
//                     case "04":
//                         // address high

//                         st_addressH = line.Substring(9, 4);
//                         AddrH = HexToDWord(st_addressH);
//                         AddressH = (UInt16)AddrH;
//                         /*
//                         RxBuffer = SendCommand(CMD_UPDATE_ADDRESS, "00");

//                         if (RxBuffer.Substring(0, 7) == "@00UA00")
//                         {
//                             res = 0;
//                         }
//                         else if (RxBuffer.Substring(0, 7) == "@00UA40")
//                         {
//                             MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;
//                         }
//                         else
//                         {
//                             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                             StartBtn.Enabled = true;
//                             StartBtn.Text = "Upgrade Fw";
//                             serialPort1.Close();
//                             return;

//                         }

//                         */

//                         break;
//                     case "05":
//                         // entry point
//                         EntryPointAddressH = HexToDWord(line.Substring(9, 4));
//                         EntryPointAddressL = HexToDWord(line.Substring(13, 4));
//                         EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
//                         break;
//                     case "01":
//                         // end of file
//                         break;
//                     default:
//                         //st_addressH = line.Substring(9, 4);

//                         break;



//                 }


//                 num_line++;
//                 /*
//                 if (line_to_debug == num_line)
//                 {
//                     goto end_verify;
//                 }

//                 */
//                 Progress2 = ((int)num_line * (int)100) / (int)tot_line_dsp;
//                 if (Progress2 != OldProgress)
//                 {
//                     OldProgress = Progress2;
//                     progressBarVerify.Value = Progress2;
//                     lblFase4.Text = "Flash DSP verifying...." + Progress2.ToString() + " %";
//                     this.Refresh();
//                 }

//             } while (!done);

//             sr8.Close();


//             if (verify_ok == true)
//             {

//                 lblFase4.ForeColor = Color.Green;
//                 lblFase4.Text = "Flash DSP verified successfully!";
//             }
//             else
//             {
//                 lblFase4.ForeColor = Color.Red;
//                 lblFase4.Text = "Flash DSP verify failed!";
//             }

//             DisplayIncrementalMessage("completed!\n");
//             this.Refresh();





//         skip_verify_dsp:

//         end_verify_dsp:






//             //-------------------------------------------------
//             //  info sect programming
//             //-------------------------------------------------
//             if (verify_ok == true)
//             {
//                 RxBuffer = SendCommand(CMD_END_UPDATE_DSP, "0100");
//             }
//             else
//             {
//                 RxBuffer = SendCommand(CMD_END_UPDATE_DSP, "0101");
//                 DisplayIncrementalMessage("completed!\n");
//                 DisplayIncrementalMessage("Fw upgrade failed!\n");
//                 this.Refresh();
//                 goto upgrade_dsp_end;
//             }
//             if (RxBuffer != "")
//             {
//                 if (RxBuffer.Substring(0, 7) == "@00UF00")
//                 {
//                     res = 0;
//                     MessageBox.Show("Firmware Upgrade completed successfully!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Exclamation);


//                 }
//                 else if (RxBuffer.Substring(0, 7) == "@00UF40")
//                 {
//                     MessageBox.Show("RDP error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;
//                 }
//                 else
//                 {
//                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                     StartBtn.Enabled = true;
//                     StartBtn.Text = "Upgrade Fw";
//                     serialPort1.Close();
//                     return;

//                 }
//             }
//             else
//             {

//                 MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
//                 StartBtn.Enabled = true;
//                 StartBtn.Text = "Upgrade Fw";
//                 serialPort1.Close();
//                 return;
//             }


//             upgrade_dsp_end:




//             StartBtn.Enabled = true;
//             StartBtn.Text = "Upgrade Fw";

//             serialPort1.Close();


//     }
    
}
