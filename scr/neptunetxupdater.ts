import { createReadStream, promises as fs } from 'fs';
import * as readline from 'readline';
import { SerialPort } from "serialport";
import { BaseUpdater, DeviceType } from "./baseupdater";
import { getHexFileMeta, HexFileMeta } from "./hexfileHelper";
import { buildChargerProtocolPacket, buildProtocolPacket, CMD_END_UPDATE_DSP, CMD_SEND_DATA, CMD_SEND_DATA_DSP, CMD_START_UPDATE_DSP, CMD_UPDATE_ADDRESS_HIGH_DSP, CMD_UPDATE_ADDRESS_HIGH_STM32, CMD_UPDATE_DATA_REMAINDER_DSP, CMD_UPDATE_DATA_REMAINDER_STM32, CMD_UPDATE_ERASE_DSP } from "./serialprotocol";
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
        const fileStream = createReadStream(hexFileInfo.fileName!);
        const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
        let error: any = null;
        rl.on('error', err => { error = err; });
        fileStream.on('error', err => { error = err; });
        try {
            // Open the file
            // Open the file as a stream for line-by-line reading
            //const fileStream = createReadStream(hexFileInfo.fileName!);
            //const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

            let num_line = 0;
            let Progress2 = 0;
            let OldProgress = 0;
            let AddrH = 0;
            let currentAddress = 0;
            let currentAddressOld = 0;
            let fwData = "";
            let nByteOld = 0;
            for await (const line of rl) {
                if (error) throw error;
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

                            
                            // vediamo se ci sono "salti di adrress nel file HEX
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

                        //retry_send_command1:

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


                            //// inviamo una memorizzazione del blocco corrente
                            // we send a memory of the current block
                            const packet2 = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_STM32, "00000001");
                            const reply = await this.SendCommandAndParse(this.serialPort!, packet2, 3000);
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
                    await fileStream.close();
                    throw error;
                }
                
            }
        } catch (error) {
            console.error(`Error sending firmware data:`, error);
            throw error;
        } finally {
            rl.close();
            fileStream.close();
        }

        const packet2 = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_STM32, "00000001");
        const reply = await this.SendCommandAndParse(this.serialPort!, packet2);
        if (!reply || reply.errorCode !== '00')
        {
            console.error("Communication error! Firmware upgrade failed!");
            throw new Error(`Failed to send block data due to device error: ${reply?.errorCode}`);
        }
        console.log('Firmware data sending completed.');

    }

    private async sendDSPFirmware(dspFileInfo: HexFileMeta): Promise<void> {
        const fileStream = createReadStream(dspFileInfo.fileName!);
        const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });
        let error: any = null;
        rl.on('error', err => { error = err; });
        fileStream.on('error', err => { error = err; });
        try {
            // Open the file
            // Open the file as a stream for line-by-line reading
            //const fileStream = createReadStream(dspFileInfo.fileName!);
            //const rl = readline.createInterface({ input: fileStream, crlfDelay: Infinity });

            let num_line = 0;
            let Progress2 = 0;
            let OldProgress = 0;
            let AddrH = 0;
            let currentAddress = 0;
            let currentAddressOld = 0;
            let fwData = "";
            let nByteOld = -1;
            for await (const line of rl) {
                if (error) throw error;
                try {
                    // extract the record type and byte count
                    const rec_type = line.substring(7, 9);
                    const num_byte = line.substring(1, 3);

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
                            break;
                        default:
                            break;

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
                    //await fileStream.close();
                    throw error;
                }
                
            }
        } catch (error) {
            console.error(`Error sending DSP firmware data:`, error);
            //throw error;
        } finally {
            rl.close();
            //fileStream.close();
        }

        let packet = buildProtocolPacket(CMD_UPDATE_DATA_REMAINDER_DSP, "00000001");
        let reply = await this.SendCommandAndParse(this.serialPort!, packet);
        if (!reply || reply.errorCode !== '00')
        {
            console.error("Communication error! Firmware upgrade failed!");
            throw new Error(`Failed to send DSP block data due to device error: ${reply?.errorCode}`);
        }

        // Do verify DSP flash.

        // End DSP 
        packet = buildProtocolPacket(CMD_END_UPDATE_DSP, "00000100");
        reply = await this.SendCommandAndParse(this.serialPort!, packet);
        if (!reply || reply.errorCode !== '00')
        {
            console.error(`Communication error!Failed to send DSP end update due to device error: ${reply?.errorCode}`);
            throw new Error(`Failed to send DSP end update due to device error: ${reply?.errorCode}`);
        }
        console.log('DSP firmware data sending completed.');

    }

    
}
