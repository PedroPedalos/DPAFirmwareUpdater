import { SerialPort } from "serialport";
import { IBaseUpdater } from "./ibaseupdater";
import { ProtocolCommandTypes, readLineWithTimeout, SendCommandCharger } from "./serialhelper";
import {
    ProtocolCommand,
    ParsedPacket,
    parseProtocolLine,
    buildProtocolPacket,
    buildChargerProtocolPacket,
    packetTerminator
} from './serialprotocol';
import { getHexFileMeta } from "./hexfileHelper";
import path from "path";
import { verifyProtocol } from "./protocolutil";
import { appendFileSync } from "fs";

export enum DeviceType {
    UNKNOWN,
    CHARGER,
    TRANSMITTER,
    RECEIVER,
    OTHER
}



export type DeviceInfo = {
    type: DeviceType;
    port: string;
    identifier: string;
}

export abstract class BaseUpdater implements IBaseUpdater {
    readonly TritonIdentifier = "TRITON BOOTLOADER";
    readonly NeptuneIdentifier = "NEPTUNE BOOTLOADER";
    private readonly protocolStartChar: string = '@';

    private verifyReply: (serialReply: string) => number = verifyProtocol;

    constructor(protocolStartChar: string, verifyReply?: (serialReply: string) => number) {
        this.protocolStartChar = protocolStartChar;
        this.verifyReply = verifyReply ?? verifyProtocol;
    }

    public async findDevice(): Promise<DeviceInfo | null> {
        const ports = (await SerialPort.list()).reverse(); // Reverse the list to prioritize certain ports (e.g., on Windows, COM3 and above are often USB serial devices)
        if (ports.length === 0) {
            console.log('No serial ports found.');
            return null;
        }

        for (const portinfo of ports) {
            const port = new SerialPort({ path: portinfo.path, baudRate: 115200, dataBits: 8, stopBits: 2, parity: "none", autoOpen: false });
            console.log(`Checking port: ${port.path}`);
            try {
                await new Promise<void>((resolve, reject) => {
                    port.open((err) => {
                        if (err) reject(err);
                        else resolve();
                    });
                });
            } catch (err) {
                console.error(`Failed to open port ${port.path}:`, err);
                continue;
            }
            if (!port.isOpen) {
                console.error(`Port ${port.path} is not open. Skipping.`);
                continue;
            }

            try {
                // Try Neptune protocol first, if it fails, try Triton protocol
                port.flush(); // Clear any existing data in the buffer before sending commands
                port.write('\n'); // Send a newline to trigger any potential bootloader response
                port.once('data', () => {});
                port.flush(); // Clear any existing data in the buffer before sending commands
                let response = '';
                // TODO remove workaraound when TX is no longer sending debug data
                do {
                let packet = buildProtocolPacket('RP', '');
                response = await this.SendCommand(port, packet, 100);
                } while (response.trim().indexOf('*') !== -1 && response.trim().indexOf('#') !== -1); // Keep trying until we get a non-empty response or timeout occurs
                console.log(`Received response from ${port.path}: ${response}`);
                if (response.includes(this.NeptuneIdentifier)) {
                    console.log(`Transmitter found on port ${port.path}`);

                    return {
                        type: DeviceType.TRANSMITTER,
                        port: port.path,
                        identifier: response
                    };
                }
                // Try Triton protocol
                port.flush(); // Clear any existing data in the buffer before sending commands
                let packet = buildChargerProtocolPacket('RP', '');
                response = await this.SendCommand(port, packet, 100);
                console.log(`Received response from ${port.path}: ${response}`);
                if (response.includes(this.TritonIdentifier)) {
                    console.log(`Charger found on port ${port.path}`);

                    return {
                        type: DeviceType.CHARGER,
                        port: port.path,
                        identifier: response
                    };
                }
                
            } catch (err) {
                console.error(`Error communicating with port ${port.path}:`, err);
            } finally {
                // No device found on this port, close it and continue searching
                if (port.isOpen) {
                    port.close(); // Close the port before returning device info
                }
            }
        }

        console.log('No compatible device found on any port.');
        return null;
    }

    public async listPorts(): Promise<string[]> {
        const ports = await SerialPort.list();
        return ports.map(port => port.path);
    }

    protected async OpenSerialPort(portName: string): Promise<SerialPort> {
        const port = new SerialPort({ path: portName, baudRate: 115200, dataBits: 8, stopBits: 2, parity: "none", autoOpen: false });
        console.log(`Checking port: ${port.path}`);
        if (port.isOpen) {
            console.error(`Port ${port.path} is already open. Closing it.`);
            port.close();
        }
        console.log(`Opening port ${port.path}...`);
        try {
            await new Promise<void>((resolve, reject) => {
                port.open((err) => {
                    if (err) reject(err);
                    else resolve();
                });
            });
        } catch (err) {
            console.error(`Failed to open port ${port.path}:`, err);
            throw new Error(`Failed to open port ${port.path}, error: ${err}`);
        }
        if (!port.isOpen) {
            console.error(`Port ${port.path} is not open. Skipping.`);
            throw new Error(`Failed to open port ${port.path}`);
        }

        return port;
    }

    protected async SendCommandAndParse(port: SerialPort, command: string, timeout: number = 600): Promise<ParsedPacket | null> {
        const reply = await this.SendCommand(port, command, timeout);

        return parseProtocolLine(reply);
    }

    protected async SendCommand(port: SerialPort, command: string, timeout: number = 600): Promise<string> {
        // Trace command to log file
        const logFilePath = path.join(process.cwd(), "serial_commands.log");
        try {
            appendFileSync(logFilePath, `${command}\n`);
        } catch (err) {
            console.error(`Failed to write command to log file:`, err);
        }
        const maxRetries = 4;
        let attempt = 0;
        let lastError: any = null;
        while (attempt < maxRetries) {
            try {
                port.flush();
                await new Promise<void>((resolve, reject) => {
                    port.write(command + packetTerminator, (err) => {
                        if (err) reject(err);
                        else resolve();
                    });
                });

                const reply = await readLineWithTimeout(port, timeout);
                console.log(`Sent: ${command} Received: ${reply}`);

                //

                // Verify reply validity
                const rc = this.verifyReply(reply);
                if (rc !== 0) {
                    console.error(`Received invalid reply: ${reply}`);
                    throw new Error(`Received invalid reply: ${reply}, error code: ${rc}`);
                }
                // wait 100ms after receiving reply to allow device to process before next command
                await new Promise(resolve => setTimeout(resolve, 10));
                return reply;
            } catch (error: any) {
                lastError = error;
                // Only retry on timeout error from readLineWithTimeout
                if (error && error.message && error.message.toLowerCase().includes('timeout')) {
                    attempt++;
                    console.warn(`Timeout waiting for reply for command '${command}' (attempt ${attempt}/${maxRetries}), retrying...`);
                    // Wait a bit before retrying
                    await new Promise(resolve => setTimeout(resolve, 500));
                    continue;
                } else {
                    // For other errors, do not retry
                    console.error(`Error sending command '${command}' to port ${port.path}:`, error);
                    throw error;
                }
            }
        }
        // If we get here, all retries failed
        console.error(`Failed to get reply after ${maxRetries} attempts.`);
        throw lastError || new Error(`Failed to get reply after ${maxRetries} attempts.`);
    }

    protected getVersion(strVersion: string): number[] {
        const versionComponents: string[] = strVersion.split('.');
        let maj = 0, min = 0, build = 0;
        if (versionComponents.length >= 3) {
            if (
                !isNaN(Number(versionComponents[0])) &&
                !isNaN(Number(versionComponents[1])) &&
                !isNaN(Number(versionComponents[2]))
            ) {
                maj = parseInt(versionComponents[0], 10);
                min = parseInt(versionComponents[1], 10);
                build = parseInt(versionComponents[2], 10);
            } else {
                throw new Error("Error parsing version number\n");
            }
        }
        else {
            throw new Error("Invalid version format\n");
        }
        return [maj, min, build];
    }


    protected isVersionMinorOf(ver: number[], v1: number, v2: number, v3: number): boolean {
        const maj = ver[0];
        const min = ver[1];
        const build = ver[2];
        if (maj < v1) {
            return true;
        }
        else if (maj == v1) {
            if (min < v2) {
                return true;
            }
            else if (min == v2) {
                if (build < v3) {
                    return true;
                }
            }
        }

        return false;
    }


}