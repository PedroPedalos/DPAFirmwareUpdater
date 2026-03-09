using System;
using System.Data;
using System.Diagnostics;
using System.Globalization;
using System.IO.Ports;
using System.Net.NetworkInformation; // Ensure this using directive is present

namespace DPAUpgrader
{
    internal class Program
    {
        byte[] aucCRCHi = new byte[] {
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x00, 0xC1, 0x81, 0x40,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x00, 0xC1, 0x81, 0x40,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x00, 0xC1, 0x81, 0x40,
            0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41, 0x00, 0xC1, 0x81, 0x40,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x00, 0xC1, 0x81, 0x40,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41,
            0x01, 0xC0, 0x80, 0x41, 0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x00, 0xC1, 0x81, 0x40,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40, 0x01, 0xC0, 0x80, 0x41, 0x01, 0xC0, 0x80, 0x41,
            0x00, 0xC1, 0x81, 0x40
        };



        byte[] aucCRCLo = new byte[] {
            0x00, 0xC0, 0xC1, 0x01, 0xC3, 0x03, 0x02, 0xC2, 0xC6, 0x06, 0x07, 0xC7,
            0x05, 0xC5, 0xC4, 0x04, 0xCC, 0x0C, 0x0D, 0xCD, 0x0F, 0xCF, 0xCE, 0x0E,
            0x0A, 0xCA, 0xCB, 0x0B, 0xC9, 0x09, 0x08, 0xC8, 0xD8, 0x18, 0x19, 0xD9,
            0x1B, 0xDB, 0xDA, 0x1A, 0x1E, 0xDE, 0xDF, 0x1F, 0xDD, 0x1D, 0x1C, 0xDC,
            0x14, 0xD4, 0xD5, 0x15, 0xD7, 0x17, 0x16, 0xD6, 0xD2, 0x12, 0x13, 0xD3,
            0x11, 0xD1, 0xD0, 0x10, 0xF0, 0x30, 0x31, 0xF1, 0x33, 0xF3, 0xF2, 0x32,
            0x36, 0xF6, 0xF7, 0x37, 0xF5, 0x35, 0x34, 0xF4, 0x3C, 0xFC, 0xFD, 0x3D,
            0xFF, 0x3F, 0x3E, 0xFE, 0xFA, 0x3A, 0x3B, 0xFB, 0x39, 0xF9, 0xF8, 0x38,
            0x28, 0xE8, 0xE9, 0x29, 0xEB, 0x2B, 0x2A, 0xEA, 0xEE, 0x2E, 0x2F, 0xEF,
            0x2D, 0xED, 0xEC, 0x2C, 0xE4, 0x24, 0x25, 0xE5, 0x27, 0xE7, 0xE6, 0x26,
            0x22, 0xE2, 0xE3, 0x23, 0xE1, 0x21, 0x20, 0xE0, 0xA0, 0x60, 0x61, 0xA1,
            0x63, 0xA3, 0xA2, 0x62, 0x66, 0xA6, 0xA7, 0x67, 0xA5, 0x65, 0x64, 0xA4,
            0x6C, 0xAC, 0xAD, 0x6D, 0xAF, 0x6F, 0x6E, 0xAE, 0xAA, 0x6A, 0x6B, 0xAB,
            0x69, 0xA9, 0xA8, 0x68, 0x78, 0xB8, 0xB9, 0x79, 0xBB, 0x7B, 0x7A, 0xBA,
            0xBE, 0x7E, 0x7F, 0xBF, 0x7D, 0xBD, 0xBC, 0x7C, 0xB4, 0x74, 0x75, 0xB5,
            0x77, 0xB7, 0xB6, 0x76, 0x72, 0xB2, 0xB3, 0x73, 0xB1, 0x71, 0x70, 0xB0,
            0x50, 0x90, 0x91, 0x51, 0x93, 0x53, 0x52, 0x92, 0x96, 0x56, 0x57, 0x97,
            0x55, 0x95, 0x94, 0x54, 0x9C, 0x5C, 0x5D, 0x9D, 0x5F, 0x9F, 0x9E, 0x5E,
            0x5A, 0x9A, 0x9B, 0x5B, 0x99, 0x59, 0x58, 0x98, 0x88, 0x48, 0x49, 0x89,
            0x4B, 0x8B, 0x8A, 0x4A, 0x4E, 0x8E, 0x8F, 0x4F, 0x8D, 0x4D, 0x4C, 0x8C,
            0x44, 0x84, 0x85, 0x45, 0x87, 0x47, 0x46, 0x86, 0x82, 0x42, 0x43, 0x83,
            0x41, 0x81, 0x80, 0x40
        };

        const int CMD_VERSION = 0;

        const int CMD_START_UPDATE_STM32 = 1;
        const int CMD_START_UPDATE_DSP = 2;

        const int CMD_UPDATE_ERASE_STM32 = 3;
        const int CMD_UPDATE_ERASE_DSP = 4;

        const int CMD_UPDATE_ADDRESS_HIGH_STM32 = 5;
        const int CMD_SET_ADDRESS_STM32 = 6;

        const int CMD_UPDATE_ADDRESS_HIGH_DSP = 7;
        const int CMD_SET_ADDRESS_DSP = 8;


        const int CMD_UPDATE_DATA_REMAINDER_STM32 = 9;
        const int CMD_UPDATE_DATA_REMAINDER_DSP = 10;


        const int CMD_END_UPDATE_STM32 = 11;
        const int CMD_END_UPDATE_DSP = 12;

        const int CMD_RESET_BOOTLOADER = 13;
        const int CMD_TEST = 14;
        const int CMD_FULL_ERASE = 15;

        const int CMD_RESET_AREA_CODE = 16;
        const int CMD_GET_AREA_CODE = 17;

        const int CMD_SET_HEX_TOTAL_SIZE = 18;  // programmo il size totale da trasmettere

        const int CMD_RESET = 19;

        const int LEN_SECTION = 0;
        const int START_SECTION = 1;
        const int DATA_SECTION = 2;
        const int CRC_SECTION = 3;
        const int END_SECTION = 4;
        const int ERR_SECTION = 5;

        static int ComRetryCounter = 0;
        static UInt16 SectorToErase = 0;
        static UInt32 SizeHEXFile = 0;
        static UInt32 SizeDSPFile = 0;
        static UInt32 SizeTotalFile = 0;
        static UInt16 AddressH = 0;
        static UInt16 AddressL = 0;
        static int AppRetryCounter = 0;
        static int ErrorCounter = 0;
        static string st = "";

        static string FileHEX, FileASC, FileDSP;
        static bool bootloader_area_code = false;
        static string CmdVersionResponse = "";

        static bool clearAreaCode(SerialPort serialPort)
        {
            serialPort.ReadTimeout = 500;
            string RxBuffer = SendCommand(serialPort, CMD_RESET_AREA_CODE, "00");

            if (VerifyProt(RxBuffer) == 0)
            {
                return true;
            }
            else
            {
                return false;
            }
        }

        static void clearBootloader(SerialPort serialPort)
        {
            serialPort.ReadTimeout = 500;
            SendCommand(serialPort, CMD_RESET_BOOTLOADER, "00");
            
        }

        static string findDevice() { 
        
            foreach (string s in SerialPort.GetPortNames())
            {
                try
                {
                    using (SerialPort port = new SerialPort(s, 115200, Parity.None, 8, StopBits.Two))
                    {
                        port.ReadTimeout = 500;
                        port.WriteTimeout = 1000;
                        port.Open();
                        port.DiscardInBuffer();
                        port.DiscardOutBuffer();
                        CmdVersionResponse = SendCommand(port, CMD_VERSION, "00");
                        if (CmdVersionResponse.Contains("NEPTUNE BOOTLOADER"))
                        {
                            port.Close();
                            return s; // Return the port name if the device is found
                        }
                        port.Close();
                    }
                }
                catch (Exception)
                {
                    // Ignore exceptions and continue searching
                }
            }
            return null; // Return null if the device is not found
        }

        static void Main(string[] args)
        {            

            string portName = null; // Change as needed

            Console.WriteLine("DPA Upgrader v1.3\n");                                 

            if (args.Length == 0)
            {
                Console.WriteLine("Usage:");
                Console.WriteLine(" - Firmware installation: DPAUpgrader <path_to_hex_file> <path_to_dsp_file>");
                Console.WriteLine(" - Clear area code: DPAUpgrader cleararea");
                Console.WriteLine(" - Find device: DPAUpgrader finddevice");
                Console.WriteLine(" - Clear bootloader: DPAUpgrader bootloader - Be very sure that you want to do this!");
                return;
            }

            Console.WriteLine("Searching for device...");
            portName = findDevice();
            if (portName == null) {
                portName = findDevice();
            }

                Console.WriteLine($"Using port: {portName}");
            if (portName == null)
            {
                Console.WriteLine("Error: No device found. Please connect the device and try again.");
                return;     
            }
            Console.WriteLine();                            

            string line;
            long tot_line = 0;
            bool parse_file = true;
            long num_line;
            long tot_line_dsp = 0;
            long tot_line_hex = 0;
            bool bResult = true;
            int Status = 0;
            string RxBuffer;
            int WrDataCounter = 0;
            int res, res2, res3, res4, res6, res7;
            int Progress, OldProgress;
            
            GlobalVar.Retry = 10;
            int timeout_counter = 0;
            int AppPresent = 0;

            using (SerialPort serialPort = new SerialPort(portName, 115200, Parity.None, 8, StopBits.Two))
            {
                try
                {
                    serialPort.ReadTimeout = 300;
                    serialPort.Open();
                }
                catch (UnauthorizedAccessException)
                {
                    Console.WriteLine($"Error: Access to {portName} denied or port is already open.");
                    return;
                }
                catch (IOException)
                {
                    Console.WriteLine($"Error: {portName} does not exist or is unavailable.");
                    return;
                }
                catch (ArgumentException)
                {
                    Console.WriteLine($"Error: Invalid port name '{portName}'.");
                    return;
                }
                catch (Exception ex)
                {
                    Console.WriteLine($"Unexpected error opening {portName}: {ex.Message}");
                    return;
                }

                if (args.Length == 1)
                {
                    if (args[0] == "cleararea")
                    {
                        if (clearAreaCode(serialPort))
                        {
                            Console.WriteLine("Area Code cleared successfully.");
                            Console.WriteLine("Remove the USB cable from the transmitter");
                            //Console.WriteLine(SendCommand(serialPort, CMD_RESET, "00"));
                        }
                        else
                        {
                            Console.WriteLine("Error clearing Area Code.");
                        }
                    }
                    if (args[0] == "finddevice"){

                        if (portName != null)
                        {
                            Console.WriteLine($"Device found on port: {portName}");
                            Console.WriteLine(SendCommand(serialPort, CMD_VERSION, "00"));
                        }
                        else
                        {
                            Console.WriteLine("No device found.");
                        }
                    }
                    if(args[0] == "clearbootloader")
                    {
                        Console.WriteLine("WARNING: You are about to clear the bootloader!");
                        Console.WriteLine("This action may render the device inoperable.");
                        Console.Write("Type 'YES' to confirm: ");
                        string confirmation = Console.ReadLine();
                        if (confirmation == "YES")
                        {
                            clearBootloader(serialPort);
                            Console.WriteLine("Bootloader cleared successfully.");
                            Console.WriteLine("Remove the USB cable from the transmitter");
                            Console.WriteLine(SendCommand(serialPort, CMD_RESET, "00"));
                        }
                        else
                        {
                            Console.WriteLine("Operation cancelled.");
                        }
                    }
                }
                else
                {

                    FileHEX = args[0];
                    FileDSP = args[1];

                    // Check if FileHEX exists
                    if (!File.Exists(FileHEX))
                    {
                        Console.WriteLine($"Error: File '{FileHEX}' does not exist.");
                        return;
                    }

                    // Check if FileHEX exists
                    if (!File.Exists(FileDSP))
                    {
                        Console.WriteLine($"Error: File '{FileDSP}' does not exist.");
                        return;
                    }

                    StreamReader sr = new StreamReader(FileHEX);
                    StreamReader sr2 = new StreamReader(FileHEX);
                    StreamReader sr3 = new StreamReader(FileHEX);
                    StreamReader sr4 = new StreamReader(FileHEX);

                    StreamReader sr5 = new StreamReader(FileDSP);
                    StreamReader sr6 = new StreamReader(FileDSP);
                    StreamReader sr7 = new StreamReader(FileDSP);
                    StreamReader sr8 = new StreamReader(FileDSP);

                    line = null;

                    do
                    {
                        line = sr.ReadLine();
                        if (line != null)
                            tot_line++;
                    } while (line != null && parse_file == true);
                    sr.Close();

                    // conteggio linee file HEX
                    // HEX file line count
                    do
                    {
                        line = sr5.ReadLine();
                        if (line != null)
                            tot_line++;
                    } while (line != null && parse_file == true);
                    sr5.Close();

                    // conteggio dimensione file HEX in byte
                    // HEX file size count in bytes

                    string rec_type;
                    string num_byte = "";
                    string st_addressL = "";
                    string st_addressH = "";
                    UInt32 AddrL = 0;
                    UInt32 AddrH = 0;
                    UInt32 CurrentAddress = 0;
                    UInt32 EntryPointAddress = 0;
                    UInt32 EntryPointAddressH = 0;
                    UInt32 EntryPointAddressL = 0;
                    UInt32 CurrentAddressOld = 0;
                    UInt32 nByte = 0;
                    UInt32 nByteOld = 0;
                    UInt32 TotByte = 0;

                    num_line = 0;

                    do
                    {
                        // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
                        line = sr2.ReadLine();
                        if (line == null)
                            break;
                        // estraggo il tipo di record
                        rec_type = line.Substring(7, 2);
                        num_byte = line.Substring(1, 2);
                        switch (rec_type)
                        {
                            case "00":
                                nByte += HexToDWord(num_byte);
                                // estraggo l'address

                                st_addressL = line.Substring(3, 4);
                                AddrL = HexToDWord(st_addressL);
                                CurrentAddress = AddrL + (AddrH << 16);
                                break;
                            case "04":
                                // address high
                                st_addressH = line.Substring(9, 4);
                                AddrH = HexToDWord(st_addressH);
                                break;
                            case "05":
                                // entry point
                                EntryPointAddressH = HexToDWord(line.Substring(9, 4));
                                EntryPointAddressL = HexToDWord(line.Substring(13, 4));
                                EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                                break;
                            case "01":
                                // end of file
                                break;
                            default:
                                //st_addressH = line.Substring(9, 4);

                                break;
                        }
                        num_line++;
                    } while (true);

                    sr2.Close();

                    TotByte = nByte;
                    tot_line = num_line;
                    SizeHEXFile = TotByte;
                    tot_line_hex = num_line;

                    //------------------------------------------
                    // conteggio dimensione file DSP in byte
                    //------------------------------------------
                    num_byte = "";
                    st_addressL = "";
                    st_addressH = "";
                    AddrL = 0;
                    AddrH = 0;
                    CurrentAddress = 0;
                    EntryPointAddress = 0;
                    EntryPointAddressH = 0;
                    EntryPointAddressL = 0;
                    CurrentAddressOld = 0;
                    nByte = 0;
                    nByteOld = 0;
                    TotByte = 0;
                    num_line = 0;

                    do
                    {
                        // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
                        line = sr6.ReadLine();
                        if (line == null)
                            break;
                        // estraggo il tipo di record
                        rec_type = line.Substring(7, 2);
                        num_byte = line.Substring(1, 2);
                        switch (rec_type)
                        {
                            case "00":
                                nByte += HexToDWord(num_byte);
                                // estraggo l'address

                                st_addressL = line.Substring(3, 4);
                                AddrL = HexToDWord(st_addressL);
                                CurrentAddress = AddrL + (AddrH << 16);
                                break;
                            case "04":
                                // address high
                                st_addressH = line.Substring(9, 4);
                                AddrH = HexToDWord(st_addressH);
                                break;
                            case "05":
                                // entry point
                                EntryPointAddressH = HexToDWord(line.Substring(9, 4));
                                EntryPointAddressL = HexToDWord(line.Substring(13, 4));
                                EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                                break;
                            case "01":
                                // end of file
                                break;
                            default:
                                break;

                        }

                        num_line++;

                    } while (true);

                    sr6.Close();

                    TotByte = nByte;
                    tot_line = num_line;
                    SizeDSPFile = TotByte;
                    tot_line_dsp = num_line;

                    SizeTotalFile = SizeHEXFile + SizeDSPFile;
                 
                    if (CmdVersionResponse.Contains("NEPTUNE BOOTLOADER"))
                    {
                        Console.WriteLine("Connection Established with BootManager...\n");

                        AppPresent = 0;

                        int[] ver = getVersion(CmdVersionResponse.Substring(11, (CmdVersionResponse.Length - 11 - 3)));

                        Console.WriteLine($"Bootloader Version: {ver[0]}.{ver[1]}.{ver[2]}");

                        if (IsVersionMinorOf(ver, 1, 0, 6))
                        {
                            bootloader_area_code = false;
                        }
                        else
                        {
                            bootloader_area_code = true;
                            SendCommand(serialPort, CMD_SET_HEX_TOTAL_SIZE, "00");
                        }

                    }
                    else
                    {
                        Console.WriteLine("Fw Application not allowed for fw upgrade!");
                        Console.WriteLine(CmdVersionResponse.Substring(11, (CmdVersionResponse.Length - 11 - 3)));
                    }

                    Console.WriteLine($"File HEX: {FileHEX} - Size: {SizeHEXFile} lines");
                    Console.WriteLine($"File DSP: {FileDSP} - Size: {SizeDSPFile} lines");


                    Console.WriteLine("Start Update: ", SendCommand(serialPort, CMD_START_UPDATE_STM32, "00"));
                    Console.WriteLine("");
                    Console.Write("Erasing flase");
                    UInt16 SectorCurrent = 0;
                    for (SectorCurrent = 0; SectorCurrent < 1; SectorCurrent++)
                    {
                        SectorToErase = (UInt16)(SectorCurrent);
                        Console.Write(".");
                        RxBuffer = SendCommand(serialPort, CMD_UPDATE_ERASE_STM32, "00");

                        if (RxBuffer == "")
                        {
                            Console.WriteLine("Communication error! Firmware upgrade failed!");

                            return;
                        }
                        else if (RxBuffer.Substring(0, 7) == "@00UE00")
                        {
                            res = 0;
                        }
                        else if (RxBuffer.Substring(0, 7) == "@00UE40")
                        {
                            Console.WriteLine("Erase error! Firmware upgrade failed!");
                            return;
                        }
                        else
                        {
                            Console.WriteLine("Communication error! Firmware upgrade failed!");
                            return;
                        }

                        Thread.Sleep(200);
                        Console.Write(".");
                    }
                    Console.WriteLine("Done\n");
                    //Console.WriteLine(SendCommand(serialPort, CMD_VERSION, "00"));

                    num_line = 0;
                    bResult = true;
                    Status = END_SECTION;

                    Progress = 0;
                    OldProgress = 0;

                    AddrL = 0;
                    AddrH = 0;
                    CurrentAddress = 0;
                    EntryPointAddress = 0;
                    EntryPointAddressH = 0;
                    EntryPointAddressL = 0;
                    nByte = 0;
                    num_line = 0;

                    int Progress2 = 0;
                    AppRetryCounter = 0;
                    int Current_Size = 0;

                    Console.Write("Programming flash");

                    do
                    {
                        // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
                        line = sr3.ReadLine();
                        if (line == null)
                            break;
                        // estraggo il tipo di record
                        rec_type = line.Substring(7, 2);
                        num_byte = line.Substring(1, 2);

                        if (num_line == 5634)
                        {
                            Progress2 = 1;
                        }

                        switch (rec_type)
                        {
                            case "00":
                                nByte = HexToDWord(num_byte) * 2;
                                // estraggo l'address

                                st_addressL = line.Substring(3, 4);
                                AddrL = HexToDWord(st_addressL);
                                CurrentAddress = AddrL + (AddrH << 16);
                                // estraggo la stringa comprtensiva dell'address
                                st = line.Substring(3, 4) + line.Substring(9, (int)nByte);

                                if (CurrentAddress == 0x8026A40)
                                {
                                    Progress2 = 1;
                                }

                                // vediamo se ci sono "salti di adrress nel file HEX
                                if (CurrentAddress - CurrentAddressOld != nByteOld)
                                {
                                    //// inviamo una memorizzazione del blocco corrente
                                    RxBuffer = SendCommand(serialPort, CMD_UPDATE_DATA_REMAINDER_STM32, "00");
                                    if (RxBuffer != "")
                                    {
                                        if (RxBuffer.Substring(0, 7) != "@00UU00")
                                        {
                                            // errore di CRC o altro
                                            Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                                            return;
                                        }
                                    }
                                    else
                                    {
                                        Console.WriteLine("Communication error! Firmware upgrade failed!");
                                        return;
                                    }
                                    Current_Size = 0;
                                }

                                Current_Size += (int)nByte / 2;
                                if (Current_Size >= 2048)
                                {
                                    Current_Size = 0;
                                }
                            retry_send_command1:
                                WrDataCounter++;
                                if (WrDataCounter == 67)
                                {
                                    res = 0;
                                }

                                RxBuffer = SendData(serialPort, st, "00");

                                if (RxBuffer != "" && RxBuffer.Length >= 7)
                                {
                                    if (RxBuffer.Substring(0, 7) == "@00UD00")
                                    {
                                        res = 0;
                                        AppRetryCounter = 0;
                                    }
                                    else if (RxBuffer.Substring(0, 6) == "@00UD1")
                                    {
                                        ErrorCounter++;

                                        if (RxBuffer == "")
                                        {
                                            // errore di timeout
                                            Console.WriteLine("00 timeout error!\n");
                                        }
                                        else
                                        {
                                            // errore di CRC o altro
                                            Console.WriteLine("00 other:" + RxBuffer + "\n");
                                        }

                                        if (AppRetryCounter < GlobalVar.Retry)
                                        {
                                            AppRetryCounter++;
                                            goto retry_send_command1;
                                        }
                                        Console.WriteLine("Programming error! Firmware upgrade failed!");
                                        return;
                                    }
                                }
                                else
                                {
                                    ErrorCounter++;
                                    if (RxBuffer == "")
                                    {
                                        // errore di timeout                                    
                                        Console.WriteLine(" 00-2 timeout error!\n");
                                    }
                                    else
                                    {
                                        // errore di CRC o altro
                                        Console.WriteLine("00-2 other:" + RxBuffer + "\n");
                                    }
                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_send_command1;
                                    }

                                    Console.WriteLine("Communication error! Firmware upgrade failed!");

                                    return;
                                }
                                CurrentAddressOld = CurrentAddress;
                                nByteOld = nByte / 2;

                                break;
                            case "04":
                                // address high
                                //// inviamo una memorizzazione del blocco corrente
                                RxBuffer = SendCommand(serialPort, CMD_UPDATE_DATA_REMAINDER_STM32, "00");
                                if (RxBuffer != "")
                                {
                                    if (RxBuffer.Substring(0, 7) != "@00UU00")
                                    {
                                        // errore di CRC o altro
                                        Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                                        st = RxBuffer.Substring(0, 7);
                                        return;
                                    }
                                }
                                else
                                {
                                    // errore timeout
                                    Console.WriteLine("Communication error! Firmware upgrade failed!");
                                    return;
                                }

                                Current_Size = 0;

                                st_addressH = line.Substring(9, 4);
                                AddrH = HexToDWord(st_addressH);
                                AddressH = (UInt16)AddrH;
                            retry_send_command2:
                                RxBuffer = SendCommand(serialPort, CMD_UPDATE_ADDRESS_HIGH_STM32, "00");
                                if (RxBuffer != "")
                                {
                                    if (RxBuffer.Substring(0, 7) == "@00UA40")
                                    {
                                        ErrorCounter++;

                                        if (RxBuffer == "")
                                        {
                                            // errore di timeout
                                            Console.WriteLine("04 timeout error!\n");
                                        }
                                        else
                                        {
                                            // errore di CRC o altro
                                            Console.WriteLine("04 other:" + RxBuffer + "\n");
                                        }
                                        if (AppRetryCounter < GlobalVar.Retry)
                                        {

                                            AppRetryCounter++;
                                            goto retry_send_command2;
                                        }
                                        Console.WriteLine("Programming error! Firmware upgrade failed!");
                                        return;
                                    }
                                }
                                else
                                {
                                    ErrorCounter++;

                                    if (RxBuffer == "")
                                    {
                                        // errore di timeout
                                        Console.WriteLine(" 04-2 timeout error!\n");
                                    }
                                    else
                                    {
                                        // errore di CRC o altro
                                        Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                                    }
                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_send_command2;
                                    }
                                    Console.WriteLine("Communication error! Firmware upgrade failed!");
                                    return;
                                }
                                break;
                            case "05":
                                // entry point
                                EntryPointAddressH = HexToDWord(line.Substring(9, 4));
                                EntryPointAddressL = HexToDWord(line.Substring(13, 4));
                                EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                                break;
                            case "01":
                                // end of file
                                break;
                            default:
                                //st_addressH = line.Substring(9, 4);
                                break;
                        }

                        if (num_line == 29)
                        {
                            Progress2 = 1;

                        }
                        num_line++;
                        Progress2 = ((int)num_line * (int)100) / (int)tot_line_hex;
                        if (Progress2 != OldProgress)
                        {
                            OldProgress = Progress2;
                            if (Progress2 > 100) Progress2 = 100;
                            Console.Write(".");
                        }

                    } while (true);
                    Console.WriteLine("Done\n");

                    RxBuffer = SendCommand(serialPort, CMD_UPDATE_DATA_REMAINDER_STM32, "00");


                    if (RxBuffer != "")
                    {
                        if (RxBuffer.Substring(0, 7) != "@00UU00")
                        {
                            // errore di CRC o altro
                            Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                            if (RxBuffer.Substring(0, 7) == "@00UU16")
                            {
                                Console.WriteLine("Area Code matching error! Firmware upgrade failed!");
                            }
                            return;
                        }
                    }
                    else
                    {

                        Console.WriteLine("Communication error! Firmware upgrade failed!");
                        return;
                    }

                end_program:
                    sr3.Close();

                skip_program:

                    //-------------------------------------------------
                    //  VERIFY FLASH
                    //-------------------------------------------------

                    bool verify_ok = true;
                    bool done = false;

                    OldProgress = 0;

                    Progress2 = 0;

                    //num_byte = "";
                    st_addressL = "";
                    st_addressH = "";
                    AddrL = 0;
                    AddrH = 0;
                    CurrentAddress = 0;
                    EntryPointAddress = 0;
                    EntryPointAddressH = 0;
                    EntryPointAddressL = 0;
                    nByte = 0;
                    num_line = 0;

                    string stAddress = "";
                    string stByteToRead = "";
                    string stCompare = "";
                    string stRead = "";

                    AppRetryCounter = 0;

                    Console.Write("Verifying flash");

                    do
                    {
                        // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
                        line = sr4.ReadLine();
                        if (line == null)
                            break;
                        // estraggo il tipo di record
                        rec_type = line.Substring(7, 2);
                        num_byte = line.Substring(1, 2);
                        switch (rec_type)
                        {
                            case "00":
                                nByte = HexToDWord(num_byte) * 2;
                                // estraggo l'address

                                st_addressL = line.Substring(3, 4);
                                AddrL = HexToDWord(st_addressL);
                                CurrentAddress = AddrL + (AddrH << 16);
                                // estraggo la stringa priva dell'address
                                stCompare = line.Substring(9, (int)nByte);
                                stAddress = DWordToHexString(CurrentAddress);
                                nByte = HexToDWord(num_byte);
                                stByteToRead = WordToHexString((UInt16)nByte);

                            retry_read_data:
                                RxBuffer = ReadData(serialPort, stAddress, stByteToRead);
                                if (RxBuffer == "")
                                {
                                    ErrorCounter++;
                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {
                                        AppRetryCounter++;
                                        goto retry_read_data;
                                    }
                                    Console.WriteLine("Communication timeout! Firmware upgrade failed!");
                                    verify_ok = false;
                                    done = true;

                                }
                                else if (RxBuffer.Substring(0, 7) == "@00UR00")
                                {
                                    res = 0;
                                    stRead = RxBuffer.Substring(7, (int)nByte * 2);
                                    if (stRead != stCompare)
                                    {
                                        if (AppRetryCounter < GlobalVar.Retry)
                                        {
                                            Thread.Sleep(30);
                                            AppRetryCounter++;
                                            goto retry_read_data;
                                        }
                                        Console.WriteLine("Verify compare error! Firmware upgrade failed! READ = " + stRead + " EXPECTED = " + stCompare + " ADDRESS = 0x" + stAddress);
                                        verify_ok = false;
                                        done = true;
                                    }
                                    else
                                    {
                                        AppRetryCounter = 0;
                                    }

                                }
                                else if (RxBuffer.Substring(0, 7) == "@00UR40")
                                {
                                    ErrorCounter++;

                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_read_data;
                                    }
                                    Console.WriteLine("Programming error! Firmware upgrade failed!");
                                    verify_ok = false;
                                    done = true;
                                }
                                else
                                {
                                    ErrorCounter++;

                                    if (RxBuffer == "")
                                    {
                                        // errore di timeout
                                    }
                                    else
                                    {
                                        // errore di CRC o altro
                                    }
                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_read_data;
                                    }

                                    Console.WriteLine("Communication error! Firmware upgrade failed!");
                                    verify_ok = false;
                                    done = true;
                                }
                                break;
                            case "04":
                                // address high
                                st_addressH = line.Substring(9, 4);
                                AddrH = HexToDWord(st_addressH);
                                AddressH = (UInt16)AddrH;
                                break;
                            case "05":
                                // entry point
                                EntryPointAddressH = HexToDWord(line.Substring(9, 4));
                                EntryPointAddressL = HexToDWord(line.Substring(13, 4));
                                EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                                break;
                            case "01":
                                // end of file
                                break;
                            default:
                                //st_addressH = line.Substring(9, 4);

                                break;
                        }


                        num_line++;
                        Progress2 = ((int)num_line * (int)100) / (int)tot_line_hex;
                        if (Progress2 != OldProgress)
                        {
                            OldProgress = Progress2;
                            //Console.WriteLine("Flash verifying...." + Progress2.ToString() + " %");
                            Console.Write(".");
                        }

                    } while (!done);

                    Console.WriteLine("Done\n");
                    sr4.Close();

                skip_verify:

                end_verify:


                    //-------------------------------------------------
                    //  START UPDATE DSP
                    //-------------------------------------------------
                    timeout_counter = 0;
                    res = -1;
                    do
                    {
                        RxBuffer = SendCommand(serialPort, CMD_START_UPDATE_DSP, "00");
                        res = VerifyProt(RxBuffer);
                        if (timeout_counter > 30)
                        {
                            Console.WriteLine("Device not responding! Operation aborted");
                            return;
                        }
                    } while (!(res == 0));

                    System.Threading.Thread.Sleep(200);
                    serialPort.ReadTimeout = 3000;

                    //----------------------------------------------
                    // ERASE settori da 16 a 252
                    //----------------------------------------------
                    // imposto il settore su cui fare l'erase
                    // NB!!!! Non importano i settori, sul bootloader e' un comando unico
                    SectorCurrent = 0;
                    for (SectorCurrent = 0; SectorCurrent < 1; SectorCurrent++)
                    {
                        SectorToErase = (UInt16)(SectorCurrent);

                        RxBuffer = SendCommand(serialPort, CMD_UPDATE_ERASE_DSP, "00");

                        if (RxBuffer == "")
                        {
                            Console.WriteLine(" Communication error! Firmware upgrade failed!");
                            return;
                        }
                        else if (RxBuffer.Substring(0, 7) == "@00UX00")
                        {
                            res = 0;
                        }
                        else if (RxBuffer.Substring(0, 7) == "@00UX40")
                        {
                            Console.WriteLine(" Erase error! Firmware upgrade failed!");
                            return;
                        }
                        else
                        {
                            Console.WriteLine(" Communication error! Firmware upgrade failed!");
                            return;
                        }

                        Console.Write("Erasing Dsp FLASH " + SectorToErase.ToString() + "...");
                        Thread.Sleep(200);
                        Console.WriteLine("Done\n");
                    }

                skip_erase_dsp:
                    Current_Size = 0;
                    //-------------------------------------------------
                    //  PROGRAM DSP FLASH
                    //-------------------------------------------------

                    serialPort.ReadTimeout = 300;

                    Thread.Sleep(3000);

                    OldProgress = 0;
                    Progress2 = 0;

                    st_addressL = "";
                    st_addressH = "";
                    AddrL = 0;
                    AddrH = 0;
                    CurrentAddress = 0;
                    EntryPointAddress = 0;
                    EntryPointAddressH = 0;
                    EntryPointAddressL = 0;
                    nByte = 0;
                    num_line = 0;
                    AppRetryCounter = 0;

                    Console.Write("Programming DSP Flash");
                    do
                    {
                        // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
                        line = sr7.ReadLine();
                        if (line == null)
                            break;
                        // estraggo il tipo di record
                        rec_type = line.Substring(7, 2);
                        num_byte = line.Substring(1, 2);

                        if (num_line == 5464)
                        {
                            Progress2 = 1;
                        }

                        switch (rec_type)
                        {
                            case "00":
                                nByte = HexToDWord(num_byte) * 2;
                                // estraggo l'address

                                st_addressL = line.Substring(3, 4);
                                AddrL = HexToDWord(st_addressL);
                                CurrentAddress = AddrL + (AddrH << 16);
                                // estraggo la stringa comprtensiva dell'address
                                st = line.Substring(3, 4) + line.Substring(9, (int)nByte);

                                // vediamo se ci sono "salti di adrress nel file HEX
                                if (CurrentAddress - CurrentAddressOld != nByteOld)
                                {
                                    //// inviamo una memorizzazione del blocco corrente
                                    RxBuffer = SendCommand(serialPort, CMD_UPDATE_DATA_REMAINDER_DSP, "00");
                                    if (RxBuffer != "")
                                    {
                                        if (RxBuffer.Substring(0, 7) != "@00UZ00")
                                        {
                                            // errore di CRC o altro
                                            Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                                            return;
                                        }
                                    }
                                    else
                                    {
                                        // errore timeout
                                        Console.WriteLine("Communication error! Firmware upgrade failed!");
                                        return;
                                    }
                                    Current_Size = 0;
                                }

                                Current_Size += (int)nByte / 2;
                            retry_send_command1:
                                WrDataCounter++;
                                if (Current_Size >= 2048)
                                {
                                    RxBuffer = SendDataDSP(serialPort, st, "00");
                                    Current_Size = 0;
                                }
                                else
                                {
                                    RxBuffer = SendDataDSP(serialPort, st, "00");

                                }
                                if (RxBuffer != "" && RxBuffer.Length >= 7)
                                {
                                    if (RxBuffer.Substring(0, 7) == "@00UY00")
                                    {
                                        res = 0;
                                        AppRetryCounter = 0;
                                    }
                                    else if (RxBuffer.Substring(0, 6) == "@00UY1")
                                    {
                                        ErrorCounter++;
                                        if (RxBuffer == "")
                                        {
                                            // errore di timeout
                                            Console.WriteLine(" 00 timeout error!\n");
                                        }
                                        else
                                        {
                                            // errore di CRC o altro
                                            Console.WriteLine("00 other:" + RxBuffer + "\n");
                                        }
                                        if (AppRetryCounter < GlobalVar.Retry)
                                        {
                                            AppRetryCounter++;
                                            goto retry_send_command1;
                                        }

                                        Console.WriteLine("Programming error! Firmware upgrade failed!");
                                        return;
                                    }
                                }
                                else
                                {
                                    ErrorCounter++;
                                    if (RxBuffer == "")
                                    {
                                        // errore di timeout
                                        Console.WriteLine(" 00-2 timeout error!\n");
                                    }
                                    else
                                    {
                                        // errore di CRC o altro
                                        Console.WriteLine("00-2 other:" + RxBuffer + "\n");
                                    }
                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_send_command1;
                                    }

                                    Console.WriteLine("Communication error! Firmware upgrade failed!");
                                    return;
                                }
                                CurrentAddressOld = CurrentAddress;
                                nByteOld = nByte / 2;

                                break;
                            case "04":
                                // address high


                                //// inviamo una memorizzazione del blocco corrente
                                RxBuffer = SendCommand(serialPort, CMD_UPDATE_DATA_REMAINDER_DSP, "00");
                                if (RxBuffer != "")
                                {
                                    if (RxBuffer.Substring(0, 7) != "@00UZ00")
                                    {
                                        // errore di CRC o altro
                                        Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                                        st = RxBuffer.Substring(0, 7);
                                        return;
                                    }
                                }
                                else
                                {
                                    // errore timeout
                                    Console.WriteLine("Communication error! Firmware upgrade failed!");

                                    return;
                                }

                                Current_Size = 0;


                                st_addressH = line.Substring(9, 4);
                                AddrH = HexToDWord(st_addressH);
                                AddressH = (UInt16)AddrH;
                            retry_send_command2:
                                RxBuffer = SendCommand(serialPort, CMD_UPDATE_ADDRESS_HIGH_DSP, "00");
                                if (RxBuffer != "")
                                {
                                    if (RxBuffer.Substring(0, 7) == "@00UG40")
                                    {
                                        ErrorCounter++;
                                        if (RxBuffer == "")
                                        {
                                            // errore di timeout
                                            Console.WriteLine(" 04 timeout error!\n");
                                        }
                                        else
                                        {
                                            // errore di CRC o altro
                                            // errore di CRC o altro
                                            Console.WriteLine("04 other:" + RxBuffer + "\n");
                                        }
                                        if (AppRetryCounter < GlobalVar.Retry)
                                        {

                                            AppRetryCounter++;
                                            goto retry_send_command2;
                                        }

                                        Console.WriteLine("Programming error! Firmware upgrade failed!");
                                        return;
                                    }
                                    else
                                    {

                                    }
                                }
                                else
                                {
                                    ErrorCounter++;
                                    if (RxBuffer == "")
                                    {
                                        // errore di timeout
                                        Console.WriteLine(" 04-2 timeout error!\n");
                                    }
                                    else
                                    {
                                        // errore di CRC o altro
                                        Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                                    }
                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_send_command2;
                                    }

                                    Console.WriteLine("Communication error! Firmware upgrade failed!");
                                    return;
                                }

                                break;
                            case "05":
                                // entry point
                                EntryPointAddressH = HexToDWord(line.Substring(9, 4));
                                EntryPointAddressL = HexToDWord(line.Substring(13, 4));
                                EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                                break;
                            case "01":
                                // end of file
                                break;
                            default:
                                //st_addressH = line.Substring(9, 4);

                                break;

                        }
                        if (num_line == 29)
                        {
                            Progress2 = 1;
                        }
                        num_line++;

                        Progress2 = ((int)num_line * (int)100) / (int)tot_line_dsp;
                        if (Progress2 != OldProgress)
                        {
                            OldProgress = Progress2;
                            if (Progress2 > 100)
                                Progress2 = 100;

                            //Console.WriteLine("DSP Flash programming...." + Progress2.ToString() + " %");
                            Console.Write(".");
                        }

                    } while (true);

                    Console.WriteLine("Done\n");

                    RxBuffer = SendCommand(serialPort, CMD_UPDATE_DATA_REMAINDER_DSP, "00");


                    if (RxBuffer != "")
                    {
                        if (RxBuffer.Substring(0, 7) != "@00UZ00")
                        {
                            // errore di CRC o altro
                            Console.WriteLine("04-2 other:" + RxBuffer + "\n");
                            return;
                        }
                    }
                    else
                    {

                        Console.WriteLine("Communication error! Firmware upgrade failed!");
                        return;
                    }

                end_dsp_program:
                    sr7.Close();

                    //Console.WriteLine("Flash programming completed!\n");

                    Thread.Sleep(3000);

                    OldProgress = 0;
                    Progress2 = 0;
                    st_addressL = "";
                    st_addressH = "";
                    AddrL = 0;
                    AddrH = 0;
                    CurrentAddress = 0;
                    EntryPointAddress = 0;
                    EntryPointAddressH = 0;
                    EntryPointAddressL = 0;
                    nByte = 0;
                    num_line = 0;

                    stAddress = "";
                    stByteToRead = "";
                    stCompare = "";
                    stRead = "";
                    done = false;

                    AppRetryCounter = 0;

                    verify_ok = true;

                    Console.Write("Verifying DSP Flash");

                    do
                    {
                        // leggo una linea che contiene 24 byte in ascii (48 byte) + 24 blank = 72 byte
                        line = sr8.ReadLine();
                        if (line == null)
                        {
                            break;
                        }
                        // estraggo il tipo di record
                        rec_type = line.Substring(7, 2);
                        num_byte = line.Substring(1, 2);
                        switch (rec_type)
                        {
                            case "00":
                                nByte = HexToDWord(num_byte) * 2;
                                // estraggo l'address

                                st_addressL = line.Substring(3, 4);
                                AddrL = HexToDWord(st_addressL);
                                CurrentAddress = AddrL + (AddrH << 16);
                                // estraggo la stringa priva dell'address
                                stCompare = line.Substring(9, (int)nByte);




                                stAddress = DWordToHexString(CurrentAddress);
                                nByte = HexToDWord(num_byte);
                                stByteToRead = WordToHexString((UInt16)nByte);

                            retry_read_dsp_data:
                                RxBuffer = ReadDataDSP(serialPort, stAddress, stByteToRead);
                                if (RxBuffer == "")
                                {

                                    ErrorCounter++;

                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_read_dsp_data;
                                    }
                                    Console.WriteLine("Communication timeout! Firmware upgrade failed!");
                                    verify_ok = false;
                                    done = true;

                                }
                                else if (RxBuffer.Substring(0, 7) == "@00UK00")
                                {
                                    res = 0;
                                    stRead = RxBuffer.Substring(7, (int)nByte * 2);
                                    if (stRead != stCompare)
                                    {
                                        if (AppRetryCounter < GlobalVar.Retry)
                                        {

                                            System.Threading.Thread.Sleep(30);
                                            AppRetryCounter++;
                                            goto retry_read_dsp_data;
                                        }

                                        Console.WriteLine("/nVerify compare error! Firmware upgrade failed! READ = " + stRead + " EXPECTED = " + stCompare + " ADDRESS = 0x" + stAddress);
                                        verify_ok = false;
                                        done = true;
                                        return;
                                    }
                                    else
                                    {
                                        AppRetryCounter = 0;
                                    }

                                }
                                else if (RxBuffer.Substring(0, 7) == "@00UK40")
                                {
                                    ErrorCounter++;

                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_read_dsp_data;
                                    }
                                    Console.WriteLine("Programming error! Firmware upgrade failed!");

                                    verify_ok = false;
                                    done = true;
                                    return;
                                }
                                else
                                {
                                    ErrorCounter++;

                                    if (AppRetryCounter < GlobalVar.Retry)
                                    {

                                        AppRetryCounter++;
                                        goto retry_read_dsp_data;
                                    }

                                    Console.WriteLine("Communication error! Firmware upgrade failed!");
                                    verify_ok = false;
                                    done = true;

                                }
                                break;
                            case "04":
                                // address high

                                st_addressH = line.Substring(9, 4);
                                AddrH = HexToDWord(st_addressH);
                                AddressH = (UInt16)AddrH;

                                break;
                            case "05":
                                // entry point
                                EntryPointAddressH = HexToDWord(line.Substring(9, 4));
                                EntryPointAddressL = HexToDWord(line.Substring(13, 4));
                                EntryPointAddress = EntryPointAddressL + (EntryPointAddressH << 16);
                                break;
                            case "01":
                                // end of file
                                break;
                            default:
                                //st_addressH = line.Substring(9, 4);

                                break;
                        }
                        num_line++;

                        Progress2 = ((int)num_line * (int)100) / (int)tot_line_dsp;
                        if (Progress2 != OldProgress)
                        {
                            OldProgress = Progress2;

                            Console.Write(".");
                        }

                    } while (!done);

                    Console.WriteLine("Done");

                    sr8.Close();

                    if (verify_ok == false)
                    {
                        Console.WriteLine("Flash DSP verify failed!");
                    }
                skip_verify_dsp:
                end_verify_dsp:

                    //-------------------------------------------------
                    //  info sect programming
                    //-------------------------------------------------
                    if (verify_ok == true)
                    {
                        RxBuffer = SendCommand(serialPort, CMD_END_UPDATE_DSP, "0100");
                    }
                    else
                    {
                        RxBuffer = SendCommand(serialPort, CMD_END_UPDATE_DSP, "0101");
                        Console.WriteLine("\n");
                        Console.WriteLine("completed!\n");
                        Console.WriteLine("Fw upgrade failed!\n");
                        goto upgrade_dsp_end;
                    }
                    if (RxBuffer != "")
                    {
                        if (RxBuffer.Substring(0, 7) == "@00UF00")
                        {
                            res = 0;
                            Console.WriteLine("\nFirmware Upgrade completed successfully!");
                        }
                        else if (RxBuffer.Substring(0, 7) == "@00UF40")
                        {
                            Console.WriteLine("RDP error! Firmware upgrade failed!");
                            return;
                        }
                        else
                        {
                            Console.WriteLine("Communication error! Firmware upgrade failed!");
                            return;
                        }
                    }
                    else
                    {
                        Console.WriteLine("Communication error! Firmware upgrade failed!");
                        return;
                    }
                }
            upgrade_dsp_end:
                try
                {
                    serialPort.Close();
                }
                catch (Exception ex)
                {
                    //Just let it pass
                }
                Console.WriteLine("Done");
                
            }
            return;
        }

        static string SendCommand(SerialPort serialPort1, int command_type, string address)
        {

            string strTxBuf, BCD, strRx, st;
            byte[] bufTmp = new byte[1024];
            byte[] RxData = new byte[1024];
            int counter = 0;

            strRx = "";
            ComRetryCounter = 0;

            switch (command_type)
            {
                case CMD_VERSION: // VERSION
                    strTxBuf = "@" + "00" + "RP";
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_START_UPDATE_STM32: // START UPDATE_STM32
                    st = DWordToHexString(SizeHEXFile);
                    strTxBuf = "@" + "00" + "US" + "0000" + "0000" + st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";
                    break;

                case CMD_UPDATE_ERASE_STM32: // ERASE SECTOR

                    st = WordToHexString(SectorToErase);
                    strTxBuf = "@" + "00" + "UE" + "0000" + st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_UPDATE_ADDRESS_HIGH_STM32: // UPDATE_ADDRESS HIGH

                    st = WordToHexString(AddressH);
                    strTxBuf = "@" + "00" + "UA" + "0000" + st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_SET_ADDRESS_STM32: // UPDATE_ADDRESS

                    st = WordToHexString(AddressH);
                    strTxBuf = "@" + "00" + "UH" + "0000" + st;
                    st = WordToHexString(AddressL);
                    strTxBuf += st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_END_UPDATE_STM32: // TERMINATE UPDATE
                    //strTxBuf = "@" + "00" + "UT" + "0000" + "0000";
                    // address e' in realtà il risultato dell'upgrade
                    strTxBuf = "@" + "00" + "UT" + "0000" + address;

                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_UPDATE_DATA_REMAINDER_STM32: // TERMINATE UPDATE
                    strTxBuf = "@" + "00" + "UU" + "0000" + "0001";

                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_START_UPDATE_DSP: // START UPDATE DSP
                    st = DWordToHexString(SizeDSPFile);
                    strTxBuf = "@" + "00" + "UB" + "0000" + "0001" + st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;


                case CMD_END_UPDATE_DSP: // TERMINATE UPDATE
                    //strTxBuf = "@" + "00" + "UF" + "0000" + "0001";
                    // address e' in realtà il risultato dell'upgrade
                    strTxBuf = "@" + "00" + "UF" + "0000" + address;

                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_UPDATE_ERASE_DSP: // ERASE SECTOR
                    //serialPort1.ReadTimeout = 3000;
                    st = WordToHexString(SectorToErase);
                    strTxBuf = "@" + "00" + "UX" + "0000" + st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;


                case CMD_UPDATE_ADDRESS_HIGH_DSP: // UPDATE_ADDRESS HIGH

                    st = WordToHexString(AddressH);
                    strTxBuf = "@" + "00" + "UG" + "0000" + st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_SET_ADDRESS_DSP: // SET ADDRESS

                    st = WordToHexString(AddressH);
                    strTxBuf = "@" + "00" + "UI" + "0000" + st;
                    st = WordToHexString(AddressL);
                    strTxBuf += st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_UPDATE_DATA_REMAINDER_DSP: // TERMINATE UPDATE
                    strTxBuf = "@" + "00" + "UZ" + "0000" + "0001";

                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_RESET_BOOTLOADER: // 
                    strTxBuf = "@" + "00" + "RB";
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";
                    break;

                case CMD_TEST: // 
                    strTxBuf = "@";
                    //BCD = CalcFCS(strTxBuf);
                    //strTxBuf = strTxBuf + BCD + "*\r";
                    //strTxBuf = strTxBuf + BCD + "*\r";
                    break;

                case CMD_FULL_ERASE: // 
                    strTxBuf = "@" + "00" + "EF";
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";

                    break;

                case CMD_RESET_AREA_CODE: // 
                    strTxBuf = "@" + "00" + "RC";
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";
                    break;

                case CMD_GET_AREA_CODE: // 
                    strTxBuf = "@" + "00" + "GC";
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";
                    break;


                case CMD_SET_HEX_TOTAL_SIZE: // START UPDATE_STM32
                    UInt32 total;
                    total = SizeHEXFile + SizeDSPFile;
                    st = DWordToHexString(total);
                    strTxBuf = "@" + "00" + "TH" + "0000" + "0000" + st;
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";
                    break;

                case CMD_RESET: // VERSION
                    strTxBuf = "@" + "00" + "WJ" + "A5A5";
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";
                    break;


                default:
                    strTxBuf = "@" + "00" + "RP";
                    BCD = CalcFCS(strTxBuf);
                    strTxBuf = strTxBuf + BCD + "*\r";
                    break;

            }
        resend:
            serialPort1.DiscardInBuffer();
            try
            {
                serialPort1.Write(strTxBuf);
            }
            catch (InvalidOperationException ex)
            {
                Console.WriteLine("Exception: " + ex.Message);
                return "";
            }

            bool done = false;
            int size_tot = 0;
            int rx_index = 0;
            int res, i;

        retry_receive:
            try
            {
                strRx = serialPort1.ReadTo("\r");
            }
            catch (TimeoutException e)
            {
                if (ComRetryCounter > GlobalVar.Retry)
                {
                    return "";
                }
                else
                {
                    if (counter < 5)
                    {
                        counter++;
                        goto retry_receive;
                    }
                    else
                    {
                        //ComRetryCounter++;
                        //goto resend;
                        return "";
                    }
                }
            }
            catch (OperationCanceledException ex)
            {
                Console.WriteLine("Exception: " + ex.Message);
                return "";
            }
            return strRx;

        }

        static int[] getVersion(string buffer)
        {
            string strVersion = buffer.Split(' ')[0]; // assume a space after the version number
            string[] versionComponents = strVersion.Split('.');
            int maj = 0, min = 0, build = 0;
            if (versionComponents.Length >= 3)
            {
                if (int.TryParse(versionComponents[0], out maj) &&
                    int.TryParse(versionComponents[1], out min) &&
                    int.TryParse(versionComponents[2], out build))
                {
                    // ok                        
                }
                else
                {
                    Console.WriteLine("Error parsing version number\n");
                }
            }
            else
            {
                Console.WriteLine("Invalid version format\n");
            }
            return new int[] { maj, min, build };
        }

        static bool IsVersionMinorOf(int[] ver, int v1, int v2, int v3)
        {
            int maj = ver[0];
            int min = ver[1];
            int build = ver[2];
            if (maj < v1)
            {
                return true;
            }
            else if (maj == v1)
            {
                if (min < v2)
                {
                    return true;
                }
                else if (min == v2)
                {
                    if (build < v3)
                    {
                        return true;
                    }
                }
            }

            return false;
        }

        static UInt32 HexToDWord(string HexValue)
        {
            UInt32 i;
            i = UInt32.Parse(HexValue, NumberStyles.HexNumber);

            return i;
        }

        static string WordToHexString(UInt16 WordValue)
        {
            string str;
            byte[] vals = { 0x00, 0x00 };
            vals[0] = (byte)((WordValue & 0xFF00) >> 8);
            vals[1] = (byte)(WordValue & 0x00FF);

            str = BitConverter.ToString(vals).Replace("-", "");
            return str;
        }

        static string DWordToHexString(UInt32 DWordValue)
        {
            string str;
            byte[] vals = { 0x00, 0x00, 0x00, 0x00 };
            vals[0] = (byte)((DWordValue & 0xFF000000) >> 24);
            vals[1] = (byte)((DWordValue & 0x00FF0000) >> 16);
            vals[2] = (byte)((DWordValue & 0x0000FF00) >> 8);
            vals[3] = (byte)(DWordValue & 0x000000FF);

            str = BitConverter.ToString(vals).Replace("-", "");
            return str;
        }

        static string ByteToHexString(Byte ByteValue)
        {
            string str;

            byte[] vals = { 0x00 };
            vals[0] = (byte)((ByteValue));
            str = BitConverter.ToString(vals).Replace("-", "");
            return str;
        }

        static string ReadData(SerialPort serialPort, string address, string byte_to_read)
        {

            string strTxBuf, BCD, strRx;
            ComRetryCounter = 0;
            strTxBuf = "@" + "00" + "UR" + "0000" + address + byte_to_read;
            BCD = CalcFCS(strTxBuf);
            strTxBuf = strTxBuf + BCD + "*\r";
            strRx = "";

        resend:

            serialPort.DiscardInBuffer();

            serialPort.Write(strTxBuf);

            //System.Threading.Thread.Sleep(10);

            try
            {
                strRx = serialPort.ReadTo("\r");
            }
            catch (TimeoutException e)
            {
                if (ComRetryCounter > GlobalVar.Retry)
                {
                    return "";
                }
                else
                {
                    System.Threading.Thread.Sleep(100);
                    ComRetryCounter++;
                    goto resend;
                }
            }
            return strRx;

        }


        static string ReadDataDSP(SerialPort serialPort, string address, string byte_to_read)
        {

            string strTxBuf, BCD, strRx;
            ComRetryCounter = 0;
            strTxBuf = "@" + "00" + "UK" + "0000" + address + byte_to_read;
            BCD = CalcFCS(strTxBuf);
            strTxBuf = strTxBuf + BCD + "*\r";
            strRx = "";

        resend:

            serialPort.DiscardInBuffer();

            serialPort.Write(strTxBuf);

            //System.Threading.Thread.Sleep(10);

            try
            {
                strRx = serialPort.ReadTo("\r");
            }
            catch (TimeoutException e)
            {
                if (ComRetryCounter > GlobalVar.Retry)
                {
                    return "";
                }
                else
                {
                    System.Threading.Thread.Sleep(100);
                    ComRetryCounter++;
                    goto resend;
                }
            }
            return strRx;

        }

        static string SendDataDSP(SerialPort serialPort,string payload, string address)
        {

            string strTxBuf, BCD, strRx;
            ComRetryCounter = 0;
            strTxBuf = "@" + "00" + "UY" + "0000" + payload;
            BCD = CalcFCS(strTxBuf);
            strTxBuf = strTxBuf + BCD + "*\r";

        resend:

            serialPort.DiscardInBuffer();

            serialPort.Write(strTxBuf);

            try
            {
                strRx = serialPort.ReadTo("\r");
            }
            catch (TimeoutException e)
            {
                if (ComRetryCounter > GlobalVar.Retry)
                {
                    return "";
                }
                else
                {
                    ComRetryCounter++;
                    goto resend;
                }
            }
            return strRx;

        }

        static string CalcFCS(string msg)
        {
            int i;
            int intBCC, intASC;
            string strTemp, strBCC;
            char chTemp1;
            byte bTemp;

            strTemp = msg;
            strBCC = "";

            intBCC = 0x00;


            for (i = 0; i < strTemp.Length; i++)
            {
                chTemp1 = strTemp[i];

                intASC = (int)chTemp1;

                intBCC = intBCC ^ intASC;
            }
            bTemp = (byte)intBCC;

            strBCC = ByteToHexString(bTemp);

            /*
           chChar = CChar(strTemp1)
            strTemp1 = strTemp.Remove(0, i + 1)
            intAsc = Asc(chChar)
            intBCC = intBCC Xor intAsc
            */

            return strBCC;
        }

        static int VerifyProt(string msg)
        {
            char ch;
            int len;
            string strtmp, strBCDOrig, BCD;

            // N.B. Per come e' fatto il meccanismo di ricezione il CR finale non c'e' piu'

            len = msg.Length;
            if (len < 3)
                return -1;
            ch = msg[0];

            if (ch != '@')
            {
                // err di protocollo
                return -1;
            }
            ch = msg[len - 1];
            ch = msg[len - 1];
            if (ch != '*')
            {
                // err di protocollo
                return -1;
            }
            if (msg[3] == 'R')
            {
                if (!(msg[4] == 'D' || msg[4] == 'P' || msg[4] == 'F' || msg[4] == 'C'))
                {
                    // cmd inesistente
                    return -2;
                }
                if (msg[4] == 'D')
                {
                    if (len != 17)  // @00RDaaaallllBB*/r
                        return -1;
                }

            }
            else if (msg[3] == 'W')
            {
                if (!(msg[4] == 'D' || msg[4] == 'J' || msg[4] == 'F'))
                {
                    // cmd inesistente
                    return -2;
                }
                if (msg[4] == 'D')
                {
                    int len1, len2;
                    len1 = len - 12;
                    len2 = len1 / 4;
                    // guardo se i dati sono multipli di 4!!!
                    if ((len2 * 4) != len1)  // @00RDaaaallllBB*/r
                        return -1;
                }
            }
            else if (msg[3] == 'T')
            {
                if (!(msg[4] == 'S'))
                {
                    // cmd inesistente
                    return -2;
                }
            }
            else if (msg[3] == 'E')
            {
                if (!(msg[4] == 'F'))
                {
                    // cmd inesistente
                    return -2;
                }
            }

            else if (msg[3] == 'U')
            {
                if (!(msg[4] == 'D') && !(msg[4] == 'S') && !(msg[4] == 'E') && !(msg[4] == 'B') && !(msg[4] == 'T') && !(msg[4] == 'W') && !(msg[4] == 'R') && !(msg[4] == 'A'))
                {
                    // cmd inesistente
                    return -2;
                }
            }
            else if (msg[3] == 'G')
            {
                if (!(msg[4] == 'C'))
                {
                    // cmd inesistente
                    return -2;
                }
            }
            else
            {
                return -2;
            }

            // controllo FSC
            strtmp = msg.Substring(0, len - 3);
            strBCDOrig = msg.Substring(len - 3, 2);
            BCD = CalcFCS(strtmp);
            if (BCD != strBCDOrig)
            {
                // BCD Err
                return -3;
            }

            return 0;
        }

        static string SendData(SerialPort serialPort, string payload, string address)
        {

            string strTxBuf, BCD, strRx;
            int counter = 0;
            ComRetryCounter = 0;
            strTxBuf = "@" + "00" + "UD" + "0000" + payload;
            BCD = CalcFCS(strTxBuf);
            strTxBuf = strTxBuf + BCD + "*\r";

            try
            {
                serialPort.DiscardInBuffer();
            }
            catch (Exception ex)
            {
                Console.WriteLine("Exception: " + ex.Message);
                return "";
            }

            try
            {
                serialPort.Write(strTxBuf);
            }
            catch (InvalidOperationException ex)
            {
                Console.WriteLine("Exception: " + ex.Message);
                return "";
            }
            
            counter = 0;

        retry_receive:
            try
            {
                strRx = serialPort.ReadTo("\r");
            }
            catch (IOException ex)
            {
                Console.WriteLine("Connection to the device was lost (IOException): " + ex.Message);
                return "";
            }
            catch (OperationCanceledException ex)
            {
                Console.WriteLine("Connection to the device was lost (OperationCanceledException): " + ex.Message);

                return "";
            }
            catch (TimeoutException e)
            {
                if (ComRetryCounter > GlobalVar.Retry)
                {
                    return "";
                }
                else
                {
                    if (counter < 5)
                    {
                        counter++;
                        goto retry_receive;
                    }
                    else
                    {
                        return "";
                    }
                }
            }
            return strRx;

        }

        /*static void SendData(string portName, string data)
        {
            using (SerialPort serialPort = new SerialPort(portName, 115200, Parity.None, 8, StopBits.One))
            {
                serialPort.Open();
                serialPort.WriteLine(data);
                serialPort.Close();
            }
        }*/

        static string ReceiveData(string portName, int timeoutMs)
        {
            using (SerialPort serialPort = new SerialPort(portName, 115200, Parity.None, 8, StopBits.Two))
            {
                serialPort.ReadTimeout = timeoutMs;
                serialPort.Open();
                try
                {
                    string received = serialPort.ReadLine();
                    serialPort.Close();
                    return received;
                }
                catch (TimeoutException)
                {
                    serialPort.Close();
                    return string.Empty;
                }
            }
        }
    }

    static class GlobalVar
    {
        private static string m_strCOM = "";
        private static int m_Baud;
        private static int m_Read_Timeout;
        private static int m_Retry;
        private static int m_MaxCOM;

        public static string strCOM
        {

            get { return m_strCOM; }
            set { m_strCOM = value; }
        }

        public static int Baud
        {

            get { return m_Baud; }
            set { m_Baud = value; }
        }

        public static int Read_Timeout
        {

            get { return m_Read_Timeout; }
            set { m_Read_Timeout = value; }
        }

        public static int Retry
        {

            get { return m_Retry; }
            set { m_Retry = value; }
        }
        public static int MaxCOM
        {

            get { return m_MaxCOM; }
            set { m_MaxCOM = value; }
        }
    }
}

