import { DeviceInfo } from "./baseupdater.js";

export interface IBaseUpdater {
    findDevice(): Promise<DeviceInfo | null>;
    listPorts(): Promise<string[]>;
    //updateFirmware(firmwarePath: string): Promise<void>;
}