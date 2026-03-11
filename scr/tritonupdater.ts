import { SerialPort } from "serialport";
import { BaseUpdater, DeviceType } from "./baseupdater";
import { getHexFileMeta } from "./hexfileHelper";
import { buildChargerProtocolPacket } from "./serialprotocol";
import { readLineWithTimeout } from "./serialhelper";
import { verifyProtocol } from "./protocolutil";

export class TritonUpdater extends BaseUpdater {
    private serialPort: SerialPort<any> | null = null;
    
    constructor() {
        // Construct for triton with '#' start char and default verifyProtocol function 
        super( '#', verifyProtocol);
    }

    public async updateFirmware(hexFilePath: string): Promise<void> {
        console.log(`Starting Triton firmware update with file: ${hexFilePath}`);

        // Do update steps specific to Triton here, using methods from BaseUpdater as needed.
        // 1. Get HEX file metadata
        const deviceInfo = await this.findDevice();

        if (!deviceInfo || deviceInfo.type !== DeviceType.CHARGER) {
            console.error('No Triton device found. Cannot update firmware.');
            return;
        }
        console.log(`Triton device found: ${deviceInfo.identifier} on port ${deviceInfo.port}`);

        // 2. Get HEX file info (size, number of lines, etc.) - this would be a method you implement to read the HEX file and extract metadata
        console.log(`Getting hex file info for ${hexFilePath} for firmware update...`);
        const hexFileMetadataInfo = await getHexFileMeta(hexFilePath);
        console.log(`Hex file metadata: Total Bytes = ${hexFileMetadataInfo.totalBytes}, Total Lines = ${hexFileMetadataInfo.totalLines}, Entry Point Address = ${hexFileMetadataInfo.entryPointAddress}`);

        // 3. Open serial port 
        console.log(`Opening serial port ${deviceInfo.port} for firmware update...`);
        this.serialPort = await this.OpenSerialPort(deviceInfo.port);
        console.log(`Serial port ${deviceInfo.port} opened successfully.`);

        // 4. Check device type and get current firmware version
        const firmwareVersion = await this.getChargerFirmwareVersion(deviceInfo.port);
        console.log(`Current firmware version: ${firmwareVersion}`);

        console.log('Triton firmware update process completed.');
    }

    private async getChargerFirmwareVersion(portName: string): Promise<string | null> {
        try {
            const packet = buildChargerProtocolPacket('RP', '');
            
            const reply = await this.SendCommand(this.serialPort!, packet);
            
        
        if (reply.includes(this.TritonIdentifier)) {
            return reply.substring(11, (reply.length - 11 - 3));
        }
        else {
            throw new Error('Unexpected RP command response: ' + reply);
        }
        } catch (error) {
            console.error(`Error getting firmware version from port ${portName}:`, error);
            throw error;
        }
    }

    

    // public async MainThreadCharger(): Promise<void> {

    //     // First get hex file metedata info

    //     const 
    //     let path: string = "";
    //     let bResult = true;
    //     let bReceivedChar = false;
    //     let bRunning = true;
    //     let res, res2, res3, res4, res6, res7;
    //     let RxBuffer;
    //     let index_freq = 0;
    //     let i;
    //     let line;
    //     let parse_file = true;
    //     let tot_line = 0;
    //     let tot_line_hex = 0;
    //     let num_line;
    //     // UInt32[] SectAddr;
    //     // UInt32[] SectLength;
    //     // int SectCounter = 0;
    //     // string st_length, st_addr, st_byte, st;
    //     // UInt32 sect_lenght, run_addr;
    //     // Int32 CounterCurrentSection = 0;
    //     // int Status = 0;
    //     // int calcCRC = 0;
    //     // Int32 n_int = 0;
    //     let Progress = 0, OldProgress = 0;
    //     let AppPresent = 0;

    //     let timeout_counter = 0;
    //     let WrDataCounter = 0;


    //     SectAddr = new UInt32[30];
    //     SectLength = new UInt32[30];
    //     FlagFase3 = false;
    //     path = Application.StartupPath;

            
    //     StreamReader sr = new StreamReader(FileHEX);
    //     StreamReader sr2 = new StreamReader(FileHEX);
    //     StreamReader sr3 = new StreamReader(FileHEX);
    //     StreamReader sr4 = new StreamReader(FileHEX);

    //     lblBurnerVersion.Visible = false;
    //     lblFase1.ForeColor = Color.Black;
    //     lblFase2.ForeColor = Color.Black;
    //     lblFase3.ForeColor = Color.Black;

    //     line = null;

    //     // conteggio linee file HEX
    //     do {
    //         line = sr.ReadLine();
    //         if (line != null)
    //             tot_line++;



    //     } while (line != null && parse_file == true);


    //     sr.Close();

    //         // conteggio linee file HEX



    //         string rec_type;

    //         //------------------------------------------
    //         // conteggio dimensione file HEX in byte
    //         //------------------------------------------
    //         //UInt32 num_line = 0;
    //         //UInt32 nByte = 0;
    //         string num_byte = "";
    //         string st_addressL = "";
    //         string st_addressH = "";
    //         UInt32 AddrL = 0;
    //         UInt32 AddrH = 0;
    //         UInt32 CurrentAddress = 0;
    //         UInt32 EntryPointAddress = 0;
    //         UInt32 EntryPointAddressH = 0;
    //         UInt32 EntryPointAddressL = 0;
    //         UInt32 CurrentAddressOld = 0;
    //         UInt32 nByte = 0;
    //         UInt32 nByteOld = 0;
    //         UInt32 TotByte = 0;
    //     num_line = 0;

        
    //     TotByte = nByte;
    //     tot_line = num_line;
    //     SizeHEXFile = TotByte;
    //     tot_line_hex = num_line;

    //     SizeTotalFile = SizeHEXFile;


    //     num_line = 0;
    //     bResult = true;
    //     Status = END_SECTION;

    //     Progress = OldProgress = 0;

    //     lblBurnerVersion.ForeColor = Color.Blue;


    //     serialPort1.BaudRate = GlobalVar.Baud;

    //     if (serialPort1.IsOpen == true) {
    //         serialPort1.DtrEnable = false;
    //         serialPort1.Close();
    //     }


    //     InputLanguage = "";
    //     //DisplayIncrementalMessage("Waiting to connect....\n");
        
    //     res = -1;
    //     do {
    //         RxBuffer = SendCommandCharger(CMD_VERSION, "00");
    //         timeout_counter++;
    //         res = VerifyProtCharger(RxBuffer);


    //     } while (!(res == 0));

    //     if (RxBuffer.Contains("TRITON BOOTLOADER")) {
    //         lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));
    //         DisplayIncrementalMessage("Connection Established with BootManager...\n");
    //         richTextBox1.Refresh();
    //         AppPresent = 0;

    //     }
    //     else {
    //         MessageBox.Show("Fw Application not allowed for fw upgrade!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //         lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));
    //         StartBtn.Enabled = true;
    //         StartBtn.Text = "Upgrade Fw";

    //         serialPort1.Close();

    //     }



    //     if (AppPresent == 1) {
    //         // resetto il driver
    //         // reset del driver
    //         DisplayIncrementalMessage("Resetting driver...\n");
    //         richTextBox1.Refresh();
    //         //serialPort1.Write("@00WJ0000A5A55D*\r");
    //         // lo start update resetta anche il driver
    //         RxBuffer = SendCommandCharger(CMD_START_UPDATE_STM32, "00");

    //         DisplayIncrementalMessage("Waiting to connect....\n");
    //         System.Threading.Thread.Sleep(8000);
    //         timeout_counter = 0;
    //         res = -1;
    //         do {
    //             RxBuffer = SendCommandCharger(CMD_VERSION, "00");
    //             timeout_counter++;
    //             res = VerifyProtCharger(RxBuffer);
    //             if (timeout_counter > 30) {
    //                 MessageBox.Show("Device not responding to CMD_VERSION request! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                 StartBtn.Enabled = true;
    //                 StartBtn.Text = "Upgrade Fw";

    //                 serialPort1.Close();
    //                 return;

    //             }
    //             //if (RxBuffer.Contains("WJ") )
    //             if (!RxBuffer.Contains("BOOTLOADER CORTEX") && !RxBuffer.Contains("BOOTLOADER COWFAN") && !RxBuffer.Contains("BOOTLOADER AGV CORTEX")) {
    //                 // ok, ho trovato il bootloader
    //                 res = 0;
    //             }

    //         } while (!(res == 0));

    //         if (RxBuffer.Contains("BOOTLOADER CORTEX") || RxBuffer.Contains("BOOTLOADER F3")) {
    //             lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));
    //             DisplayIncrementalMessage("Connection Established with BootManager...\n");
    //             richTextBox1.Refresh();
    //             AppPresent = 0;

    //             // questo start update fa uscire il bootloader dalla WaitforStartUpdate().......e setta la seriale al nuovo baud rate
    //             timeout_counter = 0;
    //             res = -1;
    //             do {
    //                 RxBuffer = SendCommandCharger(CMD_START_UPDATE_STM32, "00");
    //                 res = VerifyProt(RxBuffer);
    //                 if (timeout_counter > 30) {
    //                     MessageBox.Show("Device not responding to CMD_START_UPDATE request! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                     StartBtn.Enabled = true;
    //                     StartBtn.Text = "Upgrade Fw";

    //                     serialPort1.Close();
    //                     return;

    //                 }


    //             } while (!(res == 0));





    //         }
    //         else {
    //             MessageBox.Show("Resseting procedure failed! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //             StartBtn.Enabled = true;
    //             StartBtn.Text = "Upgrade Fw";

    //             serialPort1.Close();
    //             return;
    //         }


    //     }
    //     else {



    //         //-----------------------------------------------------------------
    //         //-----------------------------------------------------------------
    //         //-----------------------------------------------------------------
    //         //-----------------------------------------------------------------
    //         //goto upgrade_hex_end;
    //         //-----------------------------------------------------------------
    //         //-----------------------------------------------------------------
    //         //-----------------------------------------------------------------
    //         //-----------------------------------------------------------------


    //         RxBuffer = SendCommandCharger(CMD_SET_HEX_TOTAL_SIZE, "00");
    //         res = VerifyProtCharger(RxBuffer);





    //         timeout_counter = 0;
    //         res = -1;
    //         do {
    //             RxBuffer = SendCommandCharger(CMD_START_UPDATE_STM32, "00");
    //             res = VerifyProtCharger(RxBuffer);
    //             if (timeout_counter > 30) {
    //                 MessageBox.Show("Device not responding! Operation aborted", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                 StartBtn.Enabled = true;
    //                 StartBtn.Text = "Upgrade Fw";

    //                 serialPort1.Close();
    //                 return;

    //             }


    //         } while (!(res == 0));
    //     }















    //     DisplayIncrementalMessage("Starting Upgrade process...");
    //     richTextBox1.Refresh();



    //     num_line = 0;
    //     bResult = true;
    //     Status = END_SECTION;

    //     Progress = OldProgress = 0;

    //     /*
    //                 //RxBuffer = SendCommand(CMD_VERSION, "00");
    //                 RxBuffer = SendCommand(CMD_VERSION, "00");
    //                 lblBurnerVersion.Visible = true;
    //                 lblBurnerVersion.Text = RxBuffer.Substring(11, (RxBuffer.Length - 11 - 3));


    //                 // inviamo il comando di start...
    //                 InputLanguage = "Waiting to connect....";
    //                 richTextBox1.Text = InputLanguage;
    //      * 
    //      */
    //     /*
    //     res = -1;
    //     do
    //     {
    //         RxBuffer = SendCommand(CMD_START_UPDATE, "00");
    //         res = VerifyProt(RxBuffer);

    //     } while (!(res == 0));

    //     */
    //     DisplayIncrementalMessage("started!\n");

    //     //DisplayIncrementalMessage("Changing baud rate...\n");
    //     richTextBox1.Refresh();






    //     /*
    //                 if (serialPort1.IsOpen == true)
    //                 {
    //                     serialPort1.DtrEnable = false;
    //                     serialPort1.Close();
    //                 }
    //     */


    //     if (serialPort1.IsOpen == false) {
    //         serialPort1.Open();
    //     }
    //     serialPort1.ReadTimeout = 5000;
    //     //            serialPort1.ReadTimeout = 500;


    //     lblComSetting.Text = " COM Setting: " + serialPort1.PortName.ToString() + " " + GlobalVar.Baud.ToString() + ", " + serialPort1.Parity.ToString() + ", " + serialPort1.DataBits.ToString() + ", " + serialPort1.StopBits.ToString();

    //     lblComSetting.Visible = true;




    //     parse_file:

    //     //--------------------------------------------
    //     //--------------------------------------------
    //     //--------------------------------------------
    //     //goto skip_erase;
    //     //--------------------------------------------
    //     //--------------------------------------------
    //     //--------------------------------------------

    //     //-------------------------------------------------
    //     //  ERASE FLASH
    //     //------------------------------------------------- 


    //     lblFase1.ForeColor = Color.Green;

    //     lblFase2.ForeColor = Color.Blue;

    //     if (checkBox3.Checked == false) {
    //         DisplayIncrementalMessage("Erase skipped....");
    //         lblFase2.Text = "Erase skipped....";
    //             goto skip_erase;
    //     }


    //     DisplayIncrementalMessage("Erasing sector 16.....");
    //     lblFase2.Text = "Erasing sector 16...";
    //     this.Refresh();

    //     System.Threading.Thread.Sleep(200);

    //         //----------------------------------------------
    //         // ERASE settori da 16 a 252
    //         //----------------------------------------------
    //         // imposto il settore su cui fare l'erase
    //         // NB!!!! Non importano i settori, sul bootloader e' un comando unico
    //         UInt16 SectorCurrent = 0;
    //     for (SectorCurrent = 0; SectorCurrent < 1; SectorCurrent++) {
    //         SectorToErase = (UInt16)(SectorCurrent);

    //         RxBuffer = SendCommandCharger(CMD_UPDATE_ERASE_STM32, "00");

    //         if (RxBuffer == "") {
    //             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //             StartBtn.Enabled = true;
    //             StartBtn.Text = "Upgrade Fw";
    //             serialPort1.Close();
    //             return;
    //         }
    //         else if (RxBuffer.Substring(0, 7) == "#00UE00") {
    //             res = 0;
    //         }
    //         else if (RxBuffer.Substring(0, 7) == "#00UE40") {
    //             MessageBox.Show("Erase error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //             StartBtn.Enabled = true;
    //             StartBtn.Text = "Upgrade Fw";
    //             serialPort1.Close();
    //             return;
    //         }
    //         else {
    //             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //             StartBtn.Enabled = true;
    //             StartBtn.Text = "Upgrade Fw";
    //             serialPort1.Close();
    //             return;

    //         }
    //         progressBarFlashExt.Value = SectorToErase;
    //         DisplayIncrementalMessage("erased!\n");
    //         DisplayIncrementalMessage("Erasing sector " + SectorToErase.ToString() + "...");
    //         lblFase2.Text = "Erasing sector " + SectorToErase.ToString() + "...";
    //         this.Refresh();
    //         System.Threading.Thread.Sleep(200);
    //         this.Refresh();
    //     }


    //     DisplayIncrementalMessage("erased!\n");
    //     DisplayIncrementalMessage("Erase sector successful!\n");
    //     lblFase2.ForeColor = Color.Green;
    //     lblFase2.Text = "Flash sector erased..";


    //     skip_erase:
    //     //--------------------------------------------
    //     //--------------------------------------------
    //     //--------------------------------------------
    //     serialPort1.ReadTimeout = GlobalVar.Read_Timeout;
    //         //goto skip_program;
    //         //--------------------------------------------
    //         //--------------------------------------------
    //         //--------------------------------------------

    //         int Current_Size = 0;
    //     //-------------------------------------------------
    //     //  PROGRAM FLASH
    //     //-------------------------------------------------

    //     lblFase3.ForeColor = Color.Blue;


    //     if (checkBox4.Checked == false) {
    //         DisplayIncrementalMessage("Program skipped....");
    //         lblFase2.Text = "Program skipped....";
    //             goto skip_program;
    //     }



    //     lblFase3.Text = "Flash programming....";
    //     DisplayIncrementalMessage("Programming flash sector...!\n");
    //     this.Refresh();

    //     DisplayIncrementalMessage("Reopening com port...!\n");
    //     this.Refresh();
    //     serialPort1.ReadTimeout = GlobalVar.Read_Timeout;
    //     //serialPort1.ReadTimeout = 50;
    //     serialPort1.ReadTimeout = 300;

    //     serialPort1.Close();
    //     serialPort1.Open();

    //     System.Threading.Thread.Sleep(3000);

    //     OldProgress = 0;

    //         int Progress2 = 0;

    //         int line_to_debug = 4;

    //     //num_byte = "";
    //     st_addressL = "";
    //     st_addressH = "";
    //     AddrL = 0;
    //     AddrH = 0;
    //     CurrentAddress = 0;
    //     EntryPointAddress = 0;
    //     EntryPointAddressH = 0;
    //     EntryPointAddressL = 0;
    //     nByte = 0;
    //     num_line = 0;
    //     AppRetryCounter = 0;
    //     do {
    //         // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
    //         line = sr3.ReadLine();
    //         if (line == null)
    //             break;
    //         // estraggo il tipo di record
    //         rec_type = line.Substring(7, 2);
    //         num_byte = line.Substring(1, 2);

    //         if (num_line == 5634) {
    //             Progress2 = 1;
    //         }


    //         //SetText(textBox1, num_line.ToString());

    //         switch (rec_type) {
    //             case "00":
    //                 nByte = HexToDWord(num_byte) * 2;
    //                 // estraggo l'address

    //                 st_addressL = line.Substring(3, 4);
    //                 AddrL = HexToDWord(st_addressL);
    //                 CurrentAddress = AddrL + (AddrH << 16);
    //                 // estraggo la stringa comprtensiva dell'address
    //                 st = line.Substring(3, 4) + line.Substring(9, (int)nByte);
    //                 //st = +line.Substring(9, (int)nByte);

    //                 if (CurrentAddress == 0x8026A40) {
    //                     Progress2 = 1;
    //                 }

    //                 // vediamo se ci sono "salti di adrress nel file HEX
    //                 if (CurrentAddress - CurrentAddressOld != nByteOld && (checkBox6.Checked == true)) {
    //                     //// inviamo una memorizzazione del blocco corrente
    //                     RxBuffer = SendCommandCharger(CMD_UPDATE_DATA_REMAINDER_STM32, "00");
    //                     if (RxBuffer != "") {
    //                         if (RxBuffer.Substring(0, 7) != "#00UU00") {
    //                             // errore di CRC o altro
    //                             DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
    //                             StartBtn.Enabled = true;
    //                             StartBtn.Text = "Upgrade Fw";
    //                             serialPort1.Close();
    //                             return;
    //                         }
    //                     }
    //                     else {
    //                         // errore timeout
    //                         // errore timeout
    //                         MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                         StartBtn.Enabled = true;
    //                         StartBtn.Text = "Upgrade Fw";
    //                         serialPort1.Close();
    //                         return;
    //                     }
    //                     Current_Size = 0;
    //                 }

    //                 Current_Size += (int)nByte / 2;
    //                 if (Current_Size >= 2048) {
    //                     //                            Current_Size -= 2048;
    //                     Current_Size = 0;
    //                 }
    //                 retry_send_command1:
    //                 WrDataCounter++;
    //                 if (WrDataCounter == 67) {
    //                     res = 0;
    //                 }

    //                 RxBuffer = SendDataCharger(st, "00");
    //                 if (RxBuffer != "" && RxBuffer.Length >= 7) {
    //                     if (RxBuffer.Substring(0, 7) == "#00UD00") {
    //                         res = 0;
    //                         AppRetryCounter = 0;
    //                     }
    //                     else if (RxBuffer.Substring(0, 6) == "#00UD1") {
    //                         ErrorCounter++;
    //                         lblErrCounter.Text = ErrorCounter.ToString();
    //                         if (RxBuffer == "") {
    //                             // errore di timeout
    //                             DisplayIncrementalMessage(" 00 timeout error!\n");
    //                             this.Refresh();
    //                         }
    //                         else {
    //                             // errore di CRC o altro
    //                             DisplayIncrementalMessage("00 other:" + RxBuffer + "\n");
    //                             this.Refresh();
    //                         }
    //                         if (AppRetryCounter < GlobalVar.Retry) {

    //                             AppRetryCounter++;
    //                                 goto retry_send_command1;
    //                         }


    //                         MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                         StartBtn.Enabled = true;
    //                         StartBtn.Text = "Upgrade Fw";
    //                         serialPort1.Close();
    //                         return;
    //                     }
    //                 }
    //                 else {
    //                     ErrorCounter++;
    //                     lblErrCounter.Text = ErrorCounter.ToString();
    //                     if (RxBuffer == "") {
    //                         // errore di timeout
    //                         DisplayIncrementalMessage(" 00-2 timeout error!\n");
    //                         this.Refresh();
    //                     }
    //                     else {
    //                         // errore di CRC o altro
    //                         DisplayIncrementalMessage("00-2 other:" + RxBuffer + "\n");
    //                         this.Refresh();
    //                     }
    //                     if (AppRetryCounter < GlobalVar.Retry) {

    //                         AppRetryCounter++;
    //                             goto retry_send_command1;
    //                     }

    //                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                     StartBtn.Enabled = true;
    //                     StartBtn.Text = "Upgrade Fw";
    //                     serialPort1.Close();
    //                     return;
    //                 }


    //                 CurrentAddressOld = CurrentAddress;
    //                 nByteOld = nByte / 2;

    //                 break;
    //             case "04":
    //                 // address high

    //                 if ((checkBox6.Checked == true)) {
    //                     //// inviamo una memorizzazione del blocco corrente
    //                     RxBuffer = SendCommandCharger(CMD_UPDATE_DATA_REMAINDER_STM32, "00");
    //                     if (RxBuffer != "") {
    //                         if (RxBuffer.Substring(0, 7) != "#00UU00") {
    //                             // errore di CRC o altro
    //                             DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
    //                             st = RxBuffer.Substring(0, 7);
    //                             StartBtn.Enabled = true;
    //                             StartBtn.Text = "Upgrade Fw";
    //                             serialPort1.Close();
    //                             return;
    //                         }
    //                     }
    //                     else {
    //                         // errore timeout
    //                         MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                         StartBtn.Enabled = true;
    //                         StartBtn.Text = "Upgrade Fw";
    //                         serialPort1.Close();
    //                         return;
    //                     }
    //                 }
    //                 Current_Size = 0;


    //                 st_addressH = line.Substring(9, 4);
    //                 AddrH = HexToDWord(st_addressH);
    //                 AddressH = (UInt16)AddrH;
    //                 retry_send_command2:
    //                 RxBuffer = SendCommandCharger(CMD_UPDATE_ADDRESS_HIGH_STM32, "00");
    //                 if (RxBuffer != "") {
    //                     /*
    //                     if (RxBuffer.Substring(0, 7) == "@00UA00")
    //                     {
    //                         res = 0;
    //                         AppRetryCounter = 0;

    //                         RxBuffer = SendCommand(CMD_UPDATE_DATA_REMAINDER, "00");
    //                         if (RxBuffer == "")
    //                         {
    //                             // errore di timeout
    //                             DisplayIncrementalMessage(" 04 timeout error!\n");
    //                             if (AppRetryCounter < MaxAppRetry)
    //                             {

    //                                 AppRetryCounter++;
    //                                 goto retry_send_command2;
    //                             }
    //                         }
    //                         else if (RxBuffer.Substring(0, 7) == "@00UU40")
    //                         {
    //                             DisplayIncrementalMessage("04 other:" + RxBuffer + "\n");
    //                             if (AppRetryCounter < MaxAppRetry)
    //                             {

    //                                 AppRetryCounter++;
    //                                 goto retry_send_command2;
    //                             }
    //                         }
                        
    //                     }
    //                     */
    //                     if (RxBuffer.Substring(0, 7) == "#00UA40") {
    //                         ErrorCounter++;
    //                         lblErrCounter.Text = ErrorCounter.ToString();
    //                         if (RxBuffer == "") {
    //                             // errore di timeout
    //                             DisplayIncrementalMessage(" 04 timeout error!\n");
    //                         }
    //                         else {
    //                             // errore di CRC o altro
    //                             // errore di CRC o altro
    //                             DisplayIncrementalMessage("04 other:" + RxBuffer + "\n");
    //                         }
    //                         if (AppRetryCounter < GlobalVar.Retry) {

    //                             AppRetryCounter++;
    //                                 goto retry_send_command2;
    //                         }

    //                         MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                         StartBtn.Enabled = true;
    //                         StartBtn.Text = "Upgrade Fw";
    //                         serialPort1.Close();
    //                         return;
    //                     }
    //                     else {

    //                     }
    //                 }
    //                 else {
    //                     ErrorCounter++;
    //                     lblErrCounter.Text = ErrorCounter.ToString();
    //                     if (RxBuffer == "") {
    //                         // errore di timeout
    //                         DisplayIncrementalMessage(" 04-2 timeout error!\n");
    //                     }
    //                     else {
    //                         // errore di CRC o altro
    //                         DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
    //                     }
    //                     if (AppRetryCounter < GlobalVar.Retry) {

    //                         AppRetryCounter++;
    //                             goto retry_send_command2;
    //                     }

    //                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                     StartBtn.Enabled = true;
    //                     StartBtn.Text = "Upgrade Fw";
    //                     serialPort1.Close();
    //                     return;
    //                 }




    //                 break;
    //             case "05":
    //                 // entry point
    //                 EntryPointAddressH = HexToDWord(line.Substring(9, 4));
    //                 EntryPointAddressL = HexToDWord(line.Substring(13, 4));
    //                 EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
    //                 break;
    //             case "01":
    //                 // end of file
    //                 break;
    //             default:
    //                 //st_addressH = line.Substring(9, 4);

    //                 break;

    //         }
    //         if (num_line == 29) {
    //             Progress2 = 1;
    //         }
    //         num_line++;
    //         /*
    //         if (line_to_debug == num_line)
    //         {
    //             goto end_program;
    //         }
    //         */
    //         //System.Threading.Thread.Sleep(200);
    //         Progress2 = ((int)num_line * (int)100) / (int)tot_line_hex;
    //         if (Progress2 != OldProgress) {
    //             OldProgress = Progress2;
    //             if (Progress2 > 100)
    //                 Progress2 = 100;
    //             progressBarFlashInt.Value = Progress2;
    //             lblFase3.Text = "Flash programming...." + Progress2.ToString() + " %";
    //             this.Refresh();
    //         }

    //     } while (true);
    //     if ((checkBox6.Checked == true)) {
    //         /*
    //         if (CurrentAddress == 0x803A000)
    //         {
    //             // sto cercando di
    //         }
    //         */
    //         RxBuffer = SendCommandCharger(CMD_UPDATE_DATA_REMAINDER_STM32, "00");


    //         if (RxBuffer != "") {
    //             if (RxBuffer.Substring(0, 7) != "#00UU00") {
    //                 // errore di CRC o altro
    //                 DisplayIncrementalMessage("04-2 other:" + RxBuffer + "\n");
    //                 StartBtn.Enabled = true;
    //                 StartBtn.Text = "Upgrade Fw";
    //                 if (RxBuffer.Substring(0, 7) == "#00UU16") {
    //                     MessageBox.Show("Area Code matching error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                 }
    //                 serialPort1.Close();
    //                 return;
    //             }
    //         }
    //         else {

    //             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //             StartBtn.Enabled = true;
    //             StartBtn.Text = "Upgrade Fw";
    //             serialPort1.Close();
    //             return;
    //         }
    //     }

    //     end_program:
    //     sr3.Close();



    //     lblFase3.ForeColor = Color.Green;

    //     progressBarFlashInt.Value = 100;

    //     lblFase3.Text = "Flash programming....completed!";
    //     DisplayIncrementalMessage("Flash programming....completed!\n");
    //     this.Refresh();





    //     skip_program:





    //         //-------------------------------------------------
    //         //  VERIFY FLASH
    //         //-------------------------------------------------

    //         bool verify_ok = true;
    //         bool done = false;


    //     lblFase4.ForeColor = Color.Blue;

    //     if (checkBox5.Checked == false) {
    //         DisplayIncrementalMessage("Verify skipped....");
    //         lblFase2.Text = "Verify skipped....";
    //             goto skip_verify;
    //     }
    //     //------------------------------------------------------------------
    //     //------------------------------------------------------------------
    //     //------------------------------------------------------------------
    //     //goto skip_verify;
    //     //------------------------------------------------------------------
    //     //------------------------------------------------------------------
    //     //------------------------------------------------------------------


    //     lblFase4.Text = "Flash verifying....";
    //     DisplayIncrementalMessage("Flash verifying...");
    //     this.Refresh();


    //     System.Threading.Thread.Sleep(3000);



    //     OldProgress = 0;

    //     Progress2 = 0;

    //     //num_byte = "";
    //     st_addressL = "";
    //     st_addressH = "";
    //     AddrL = 0;
    //     AddrH = 0;
    //     CurrentAddress = 0;
    //     EntryPointAddress = 0;
    //     EntryPointAddressH = 0;
    //     EntryPointAddressL = 0;
    //     nByte = 0;
    //     num_line = 0;

    //         string stAddress = "";
    //         string stByteToRead = "";
    //         string stCompare = "";
    //         string stRead = "";

    //     AppRetryCounter = 0;

    //     do {
    //         // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
    //         line = sr4.ReadLine();
    //         if (line == null)
    //             break;
    //         // estraggo il tipo di record
    //         rec_type = line.Substring(7, 2);
    //         num_byte = line.Substring(1, 2);
    //         switch (rec_type) {
    //             case "00":
    //                 nByte = HexToDWord(num_byte) * 2;
    //                 // estraggo l'address

    //                 st_addressL = line.Substring(3, 4);
    //                 AddrL = HexToDWord(st_addressL);
    //                 CurrentAddress = AddrL + (AddrH << 16);
    //                 // estraggo la stringa priva dell'address
    //                 stCompare = line.Substring(9, (int)nByte);




    //                 stAddress = DWordToHexString(CurrentAddress);
    //                 nByte = HexToDWord(num_byte);
    //                 stByteToRead = WordToHexString((UInt16)nByte);

    //                 retry_read_data:
    //                 RxBuffer = ReadData(stAddress, stByteToRead);
    //                 if (RxBuffer == "") {

    //                     ErrorCounter++;
    //                     lblErrCounter.Text = ErrorCounter.ToString();
    //                     if (AppRetryCounter < GlobalVar.Retry) {

    //                         AppRetryCounter++;
    //                             goto retry_read_data;
    //                     }
    //                     MessageBox.Show("Communication timeout! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                     verify_ok = false;
    //                     done = true;

    //                 }
    //                 else if (RxBuffer.Substring(0, 7) == "@00UR00") {
    //                     res = 0;
    //                     stRead = RxBuffer.Substring(7, (int)nByte * 2);
    //                     if (stRead != stCompare) {
    //                         if (AppRetryCounter < GlobalVar.Retry) {

    //                             System.Threading.Thread.Sleep(30);
    //                             AppRetryCounter++;
    //                                 goto retry_read_data;
    //                         }

    //                         MessageBox.Show("Verify compare error! Firmware upgrade failed! READ = " + stRead + " EXPECTED = " + stCompare + " ADDRESS = 0x" + stAddress, "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                         verify_ok = false;
    //                         done = true;

    //                     }
    //                     else {
    //                         AppRetryCounter = 0;
    //                     }

    //                 }
    //                 else if (RxBuffer.Substring(0, 7) == "@00UR40") {
    //                     ErrorCounter++;
    //                     lblErrCounter.Text = ErrorCounter.ToString();
    //                     if (AppRetryCounter < GlobalVar.Retry) {

    //                         AppRetryCounter++;
    //                             goto retry_read_data;
    //                     }
    //                     MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                     /*
    //                     StartBtn.Enabled = true;
    //                     StartBtn.Text = "Upgrade Fw";
    //                     serialPort1.Close();
    //                     return;
    //                     */
    //                     verify_ok = false;
    //                     done = true;
    //                 }
    //                 else {
    //                     ErrorCounter++;
    //                     lblErrCounter.Text = ErrorCounter.ToString();
    //                     if (RxBuffer == "") {
    //                         // errore di timeout
    //                     }
    //                     else {
    //                         // errore di CRC o altro
    //                     }
    //                     if (AppRetryCounter < GlobalVar.Retry) {

    //                         AppRetryCounter++;
    //                             goto retry_read_data;
    //                     }

    //                     MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //                     /*
    //                     StartBtn.Enabled = true;
    //                     StartBtn.Text = "Upgrade Fw";
    //                     serialPort1.Close();
    //                     return;
    //                      * */
    //                     verify_ok = false;
    //                     done = true;

    //                 }


    //                 break;
    //             case "04":
    //                 // address high

    //                 st_addressH = line.Substring(9, 4);
    //                 AddrH = HexToDWord(st_addressH);
    //                 AddressH = (UInt16)AddrH;
    //                 /*
    //                 RxBuffer = SendCommand(CMD_UPDATE_ADDRESS, "00");

    //                 if (RxBuffer.Substring(0, 7) == "@00UA00")
    //                 {
    //                     res = 0;
    //                 }
    //                 else if (RxBuffer.Substring(0, 7) == "@00UA40")
    //                 {
    //                     MessageBox.Show("Programming error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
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

    //                 */

    //                 break;
    //             case "05":
    //                 // entry point
    //                 EntryPointAddressH = HexToDWord(line.Substring(9, 4));
    //                 EntryPointAddressL = HexToDWord(line.Substring(13, 4));
    //                 EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
    //                 break;
    //             case "01":
    //                 // end of file
    //                 break;
    //             default:
    //                 //st_addressH = line.Substring(9, 4);

    //                 break;



    //         }


    //         num_line++;
    //         /*
    //         if (line_to_debug == num_line)
    //         {
    //             goto end_verify;
    //         }

    //         */
    //         Progress2 = ((int)num_line * (int)100) / (int)tot_line_hex;
    //         if (Progress2 != OldProgress) {
    //             OldProgress = Progress2;
    //             progressBarVerify.Value = Progress2;
    //             lblFase4.Text = "Flash verifying...." + Progress2.ToString() + " %";
    //             this.Refresh();
    //         }

    //     } while (!done);

    //     sr4.Close();

    //     skip_verify:

    //     end_verify:






    //     progressBarVerify.Value = 100;

    //     if (verify_ok == true) {

    //         lblFase4.ForeColor = Color.Green;
    //         lblFase4.Text = "Flash verified successfully!";
    //     }
    //     else {
    //         lblFase4.ForeColor = Color.Red;
    //         lblFase4.Text = "Flash verify failed!";
    //     }

    //     DisplayIncrementalMessage("completed!\n");
    //     this.Refresh();






    //     DisplayIncrementalMessage("Info sect programming...");
    //     this.Refresh();
    //     System.Threading.Thread.Sleep(2000);

    //     //-------------------------------------------------
    //     //  info sect programming
    //     //-------------------------------------------------
    //     if (verify_ok == true) {
    //         RxBuffer = SendCommandCharger(CMD_END_UPDATE_STM32, "0000");
    //     }
    //     else {
    //         RxBuffer = SendCommandCharger(CMD_END_UPDATE_STM32, "0001");
    //         DisplayIncrementalMessage("completed!\n");
    //         DisplayIncrementalMessage("Fw upgrade failed!\n");
    //         this.Refresh();
    //             goto upgrade_hex_end;
    //     }
    //     if (RxBuffer != "") {
    //         if (RxBuffer.Substring(0, 7) == "#00UT00") {
    //             res = 0;
    //             //MessageBox.Show("Firmware Upgrade completed successfully!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Exclamation);


    //         }
    //         else if (RxBuffer.Substring(0, 7) == "#00UT40") {
    //             MessageBox.Show("RDP error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //             StartBtn.Enabled = true;
    //             StartBtn.Text = "Upgrade Fw";
    //             serialPort1.Close();
    //             return;
    //         }
    //         else {
    //             MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //             StartBtn.Enabled = true;
    //             StartBtn.Text = "Upgrade Fw";
    //             serialPort1.Close();
    //             return;

    //         }
    //     }
    //     else {

    //         MessageBox.Show("Communication error! Firmware upgrade failed!", "Message", MessageBoxButtons.OK, MessageBoxIcon.Error);
    //         StartBtn.Enabled = true;
    //         StartBtn.Text = "Upgrade Fw";
    //         serialPort1.Close();
    //         return;
    //     }

    //     DisplayIncrementalMessage("completed!\n");
    //     DisplayIncrementalMessage("Fw upgrade completed succesfully!\n");
    //     this.Refresh();

    //     upgrade_hex_end:

    //     serialPort1.Close();
    // }
}
