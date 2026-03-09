1.1 General Information


1.1.1 Serial Transmission Behaviour

Serial communication is performed with an asynchronous serial with this setting:


· 8, N, 2

· Baud Rate 115200.

· ASCII protocol structure



1.1.2 Type of commands


Serial command are:

· Read Version

· Set Hex Total size

· Start Update STM32

· Erase STM32

· Send Update Data STM32

· Update Data Remainder STM32

· SET Address High STM32

· End Update STM32

· Start Update DSP

· Erase DSP

· Send Update Data DSP

· Update Data Remainder DSP

· Update Address High DSP

· End Update DSP



1.1.3 Device Address


Device Address is fixed to 0


1.1.4 Notation


[ ] indicates a string expressed in ASCII format

{} indicates a string expressed in HEX code

< > indicates a string expressed in BCD or a logic commandco

ASCII chars are expressed in bold

r is the CR (Carriage Return)

FCS indicates the checksum


This notation is used to indicate the code representation of the characters that

appear in the syntactic description of the command strings in this manual.



Examples:

[@] = {40} = 0100 0000 binary

<0201> = {30 32 30 31} = 00110000 00110010 00110000 00110001 binary

[*r] = {2A 0D} = 00101010 00001101 binary



1.1.5 BCH() operator


This is an operator that will be used later.

BCH() accepts a string expressed in HEX code as input and returns an ASCII string with the following rule: for each byte composed of two 4-bit HEX digits (e.g., {3F}), it generates two ASCII characters representing them ([3F]).


Examples:

BCH({6C}) = [6C] = {36 43};

BCH({3B E8 24 FA}) = [3BE824FA] = {33 42 45 38 32 34 46 41}


1.1.6 FCS Checksum

Calculation of checksum is explained in appendice. It is the EXOR of all bytes starting from [@] with payload if present


Examples:

FCS of string @00RP is 0x42 (exor of bytes 0x40, 0x30, 0x30, 0x52, 0x50)



1.2 Commands


1.2.1 READ VERSION command


To read the version of device, proceed as follows:


Send the string in the following format:




[@] [00] [RP] BCH ({FCS}) [*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[RP] Read Version command (always 2 byte)

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is{2A 0D}



ATTENTION: The string must still be converted to Hex before being sent!



Example :

[@]<00>[RP] BCH({42})[*r] = [@00RP42*r]

In byte you have: 0x40 0x30 0x30 0x52 0x50 0x34 0x32 0x2A 0x13

N.B. FCS of [@00RP] is 0x42 (calculation of byte 0x40 0x30 0x30 0x52 0x50



As a response you will get a string like this:





[@]<00>[RP]<Error Code><StringVersion>BCH({Data payload})BCH({FCS})[*r]





<Error Code> Error code: <00> if there is not any error

<StringVersion> firmware string version


Example :

[@00RP0000001.0.10 25/06/2025 NEPTUNE BOOTLOADER L4 ][68][*r]

N.B. 68 is the FCS of [@00RP0000001.0.10 25/06/2025 NEPTUNE BOOTLOADER L4 ]



1.2.2 SET HEX TOTAL SIZE command


This command allows you to set the total size of the data for the upgrade. To set the total size, you need to send the string in the following format:



[@]<00>[TH][00000000] BCH({Total Size})BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[TH] Read Version command (always 2 byte)

[00000000] Start address (always 4 byte BCD = <00000000>), in Hex is {30 30 30 30 30 30 30 30}

{Total Size} Size value.

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[TH]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO SET A TOTAL SIZE OF 209988 BYTE YOU WILL SEND AN ASCII STRING:

[@]<00>[TH][00000000]BCH({00033444})BCH({FCS})[*r] = [@00TH0000000000033444]BCH({FCS})[*r]

FCS is 0x58

As a response with no errors you will get a string like this:

[@]<00>[TH]<00>BCH{5C}[*r] = [@00TH005C*r]











1.2.3 START UPDATE STM32 command


This command allows you to start the upgrade of STM32 code. You need to send the string in the following format:



[@]<00>[US][00000000] BCH({Size Hex STM32})BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[US] Read Version command (always 2 byte)

[00000000] Start address (always 4 byte BCD = <00000000>), in Hex is {30 30 30 30 30 30 30 30}

{STM32 HEX Size} Size value of STM32 HEX only

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[US]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO START STM32 UPGRADE WITH A SIZE OF 148692 BYTE YOU WILL SEND AN ASCII STRING:

[@]<00>[US][00000000]BCH({000244D4})BCH({FCS})[*r] = [@00US00000000000244D4][34][*r]

As a response with no errors you will get a string like this:

[@]<00>[US]<00>BCH{46}[*r] = [@00US0046*r]











1.2.4 ERASE STM32 command


To erase STM32 app flash, proceed as follows:


Send the string in the following format:




[@] [00] [UE] [00000000] BCH ({FCS}) [*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UE] Read Version command (always 2 byte)

[00000000] Start address (always 4 byte BCD = <00000000>), in Hex is {30 30 30 30 30 30 30 30}

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is{2A 0D}



ATTENTION: The string must still be converted to Hex before being sent!




As a response you will get a string like this:




[@]<00>[UE]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO START STM32 ERASE YOU WILL SEND AN ASCII STRING:

[@]<00>[UE][00000000]BCH({FCS})[*r] = [@00UE00000000][50][*r]

As a response with no errors you will get a string like this:

[@]<00>[UE]<00>BCH{50}[*r] = [@00UE0050*r]








1.2.5 SEND UPDATE DATA command


This command allows you to send a set of byte with flash start address on top.

You need to send the string in the following format:



[@]<00>[UD][0000]<payload>BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UD] Read Version command (always 2 byte)

[0000] Start address (always 2 byte BCD = <0000>), in Hex is { 30 30 30 30 }

{payload} flash address + byte to program in ASCII code

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



You must send the payload of a line of record type 00 of HEX file with address low added on top:

For example this is a line of hex file of record type “00” (see HEX Intel file format)

:10201000DDC80108DFC80108E1C8010800000000B0 (B0 is HEX Intel checksum)

Payload data is DDC80108DFC80108E1C8010800000000 and tha address is 2010, then you must send 2010DDC80108DFC80108E1C8010800000000


As a response you will get a string like this:




[@]<00>[UD]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error


Example:

TO PROGRAM A SET OF 4 BYTE(A1 02 F3 9A) AT ADDRESS 6A40 YOU WILL SEND AN ASCII STRING:

[@]<00>[UD][0000]BCH({A102F39A})BCH({FCS})[*r] = [@00TH0000A102F39A]BCH({FCS})[*r]

As a response with no errors you will get a string like this:

[@]<00>[UD]<0000>BCH{53}[*r] = [@00UD0053*r]

N.B. In byte you will have:

0x40 0x30 0x30 0x55 0x44 0x30 0x30 0x30 0x30 0x41 0x31 ‘x30 0x32 0x46 0x33 0x39 0x41 + BCH({FCS}) + 0x2A 0x13

1.2.6 UPDATE DATA REMAINDER STM32 command


This command allows you to force the burn of STM32 flash with the byte contained in current buffer. You need to send the string in the following format:



[@]<00>[UU][0000][0001] BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UU] Read Version command (always 2 byte)

[0000] Start address (always 2 byte BCD = <0000>), in Hex is {30 30 30 30}

[0001] Flag (always 2 byte BCD = <0001>), in Hex is {30 30 30 31}

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[UU]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

[@]<00>[UU][0000][0001]BCH({FCS})[*r] = [@00UU00000001][41][*r]

As a response with no errors you will get a string like this:

[@]<00>[UU]<00>BCH{40}[*r] = [@00UU0040*r]













1.2.7 SET ADDRESS HIGH STM32 command


This command allows you to set ADDRESS HIGH of current data block. You need to send the string in the following format:



[@]<00>[UH][0000]BCH({Addr H})BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UA] Read Version command (always 2 byte)

[0000] Start address (always 4 byte BCD = <00000000>), in Hex is {30 30 30 30 30 30 30 30}

{Addr H} Size value.

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[UH]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO SET AN ADDRESS HIGH OF 0X0801 YOU WILL SEND AN ASCII STRING:

[@]<00>[UA][0000]BCH({0801})BCH({FCS})[*r] = [@00UA00000801][5D][*r]

As a response with no errors you will get a string like this:

[@]<00>[UA]<00>BCH{54}[*r] = [@00UA0054*r]












1.2.8 END UPDATE STM32 command


To finish STM32 update proceed as follows:


Send the string in the following format:




[@] [00] [UU] [0000][0000] BCH ({FCS}) [*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UT] Read Version command (always 2 byte)

[0000] Start address (always 2 byte BCD = <0000>), in Hex is {30 30 30 30}

<upgrade result> If upgrade OK always 2 byte BCD = <0000>, otherwise <0001>

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is{2A 0D}



ATTENTION: The string must still be converted to Hex before being sent!



Example :

[@]<00>[UT00000000] BCH({41})[*r] = [@00UT0000000041*r]



As a response you will get a string like this:




[@]<00>[UT]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO END STM32 UPDATE YOU WILL SEND AN ASCII STRING:

[@]<00>[UT][00000000]BCH({FCS})[*r] = [@00UT00000000][41][*r]

As a response with no errors you will get a string like this:

[@]<00>[UT]<00>BCH{41}[*r] = [@00UT0041*r]







1.2.9 START UPDATE DSP command


This command allows you to start the upgrade of DSP code. You need to send the string in the following format:



[@]<00>[US][00000000] BCH({Size Hex STM32})BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UB] Read Version command (always 2 byte)

[00000001] Start address (always 4 byte BCD = <00000001>), in Hex is {30 30 30 30 30 30 30 31}

{DSP HEX Size} Size value of DSP HEX only

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[UB]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO START DSP UPGRADE WITH A SIZE OF 61296 BYTE YOU WILL SEND AN ASCII STRING:

[@]<00>[UB][00000001]BCH({0000EF70})BCH({FCS})[*r] = [@00US000000010000EF70][52][*r]

As a response with no errors you will get a string like this:

[@]<00>[UB]<00>BCH{57}[*r] = [@00UB0057*r]











1.2.10 ERASE DSP command


To erase DSP app flash, proceed as follows:


Send the string in the following format:




[@] [00] [UX] [00000000] BCH ({FCS}) [*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UX] Read Version command (always 2 byte)

[00000000] Start address (always 4 byte BCD = <00000000>), in Hex is {30 30 30 30 30 30 30 30}

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is{2A 0D}



ATTENTION: The string must still be converted to Hex before being sent!




As a response you will get a string like this:




[@]<00>[UX]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO START DSP ERASE YOU WILL SEND AN ASCII STRING:

[@]<00>[UX][00000000]BCH({FCS})[*r] = [@00UX00000000][4D][*r]

As a response with no errors you will get a string like this:

[@]<00>[UX]<00>BCH{4D}[*r] = [@00UX004D*r]








1.2.11 SEND UPDATE DATA DSP command


This command allows you to send a set of byte with flash start address on top.

You need to send the string in the following format:



[@]<00>[UY][0000]<payload>BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UY] Read Version command (always 2 byte)

[0000] Start address (always 2 byte BCD = <0000>), in Hex is { 30 30 30 30 }

{payload} flash address + byte to program in ASCII code

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!


You must send the payload of a line of record type 00 of HEX file with address low added on top:

For example this is a line of hex file of record type “00” (see HEX Intel file format)

:200010000100A4AD00200008200000000000000010200008AC18A011B85BA011BC6AA011EE

(EE is HEX Intel checksum)

Payload data is 0100A4AD00200008200000000000000010200008AC18A011B85BA011BC6AA011

and the address is 0010, then you must send 00100100A4AD00200008200000000000000010200008AC18A011B85BA011BC6AA011


As a response you will get a string like this:




[@]<00>[UY]<Error Code>BCH({FCS})[*r]



<Error Code> Error code: <00> if there is not any error


Example:

TO PROGRAM A SET OF 4 BYTE(A1 02 F3 9A) AT ADDRESS 6A40 YOU WILL SEND AN ASCII STRING:

[@]<00>[UY][0000]BCH({A102F39A})BCH({FCS})[*r] = [@00UY0000A102F39A]BCH({FCS})[*r]

As a response with no errors you will get a string like this:

[@]<00>[UY]<0000>BCH{4C}[*r] = [@00UY004C*r]

N.B. In byte you will have:

0x40 0x30 0x30 0x55 0x59 0x30 0x30 0x30 0x30 0x41 0x31 ‘x30 0x32 0x46 0x33 0x39 0x41 + BCH({FCS}) + 0x2A 0x13








1.2.12 UPDATE DATA REMAINDER DSP command


This command allows you to force the burn of DSP flash with the byte contained in current buffer. You need to send the string in the following format:



[@]<00>[UZ][0000][0001] BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UZ] Read Version command (always 2 byte)

[0000] Start address (always 2 byte BCD = <0000>), in Hex is {30 30 30 30}

[0001] Flag (always 2 byte BCD = <0001>), in Hex is {30 30 30 31}

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[UZ]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

[@]<00>[UZ][0000][0001]BCH({FCS})[*r] = [@00UZ00000001][4E][*r]

As a response with no errors you will get a string like this:

[@]<00>[UZ]<00>BCH{4F}[*r] = [@00UZ004F*r]






1.2.13 SET ADDRESS HIGH DSP command


This command allows you to set ADDRESS HIGH of current data block. You need to send the string in the following format:



[@]<00>[UG][0000]BCH({Addr H})BCH({FCS})[*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UG] Read Version command (always 2 byte)

[0000] Start address (always 2 byte BCD = <0000>), in Hex is {30 30 30 30 30 30 30 30}

{Addr H} Size value.

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is {2A 0D}




ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[UG]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO SET AN ADDRESS HIGH OF 0X0000 YOU WILL SEND AN ASCII STRING:

[@]<00>[UG][0000]BCH({00})BCH({FCS})[*r] = [@00UG00000000][52][*r]

As a response with no errors you will get a string like this:

[@]<00>[UG]<00>BCH{52}[*r] = [@00UG0052*r]












1.2.14 END UPDATE DSP command


To finish STM32 update proceed as follows:


Send the string in the following format:




[@] [00] [UU] [0000][0100] BCH ({FCS}) [*r]




[@] start string char in Hex is {40}

[00] Device address (always 2 byte BCD = <00>), in Hex is {30 30}

[UF] Read Version command (always 2 byte)

[0000] Start address (always 2 byte BCD = <0000>), in Hex is {30 30 30 30}

<upgrade result> If upgrade OK always 2 byte BCD = <0100>, otherwise <0101>

{FCS} Frame Checksum (exor); BCH({FCS}) is 2 byte ({00 00}..{3F 3F}).

[*r] terminator chars, in Hex is{2A 0D}



ATTENTION: The string must still be converted to Hex before being sent!



As a response you will get a string like this:




[@]<00>[UU]<Error Code>BCH({FCS})[*r]




<Error Code> Error code: <00> if there is not any error



Example:

TO END STM32 UPDATE YOU WILL SEND AN ASCII STRING:

[@]<00>[UF][00000100]BCH({FCS})[*r] = [@00UF00000100][52][*r]

As a response with no errors you will get a string like this:

[@]<00>[UF]<00>BCH{53}[*r] = [@00UF0053*r]



1.2.15 Checksum Calculation in C#


private string CalcFCS(string msg)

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



return strBCC;

}

private unsafe string ByteToHexString(Byte ByteValue)

{

string str;


byte[] vals = { 0x00 };

vals[0] = (byte)((ByteValue));

str = BitConverter.ToString(vals).Replace("-", "");

return str;

}














1.2.16 Programming Sequence


· Send READ VERSION command to check presence of Tx Bootloader (suggested)

· Parse Stm32 HEX file to for calculate dimension in byte

· Parse Dsp HEX file to for calculate dimension in byte

· Send SET HEX TOTAL SIZE for give Tx total dimension

· Send START UPDATE STM32

· Send ERASE STM32

· Parse Stm32 HEX file and find rec “00” and rec “04” until reach end of file

1. With rec “00” verify if the current address is more then the previous number of byte. In this case send UPDATE DATA REMAINDER STM32. After in any case send UPDATE DATA STM32 with data grabbed from the current line

2. With rec “04” send a UPDATE DATA REMAINDER STM32 and after a SET ADDRESS HIGH STM32

· After end of file send UPDATE DATA REMAINDER STM32

· Send END UPDATE STM32 with result of previous operation

· Send START UPDATE DSP

· Send ERASE DSP

· Parse Dsp HEX file and find rec “00” and rec “04” until reach end of file

1. With rec “00” verify if the current address is more then the previous number of byte. In this case send UPDATE DATA REMAINDER DSP. After in any case send UPDATE DATA DSP with data grabbed from the current line

2. With rec “04” send a UPDATE DATA REMAINDER DSP and after a SET ADDRESS HIGH DSP


· After end of file send UPDATE DATA REMAINDER DSP

· Send END UPDATE DSP with result of previous operation