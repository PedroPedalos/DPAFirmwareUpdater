int VerifyProt(string msg)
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

int VerifyProtCharger(string msg)
{
    char ch;
    int len;
    string strtmp, strBCDOrig, BCD;

    // N.B. Per come e' fatto il meccanismo di ricezione il CR finale non c'e' piu'

    len = msg.Length;
    if (len < 3)
        return -1;
    ch = msg[0];

    if (ch != '#')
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

int GetValueDecimal(string source)
{
    int i, len;
    string src = "";
    char[] str = new char[9];
    //            byte[] strb = new byte[7];
    int val;

    i = source.Length;

    i = source.IndexOf("=") + 1;
    len = source.Length - (source.IndexOf("=") + 1);

    source.CopyTo(i, str, 0, len);
    
    src = new string(str);

    val = int.Parse(src, NumberStyles.Integer);

    return val;
}

string WordToHexString(UInt16 WordValue)
{
    string str;
    byte[] vals = { 0x00, 0x00 };
    vals[0] = (byte)((WordValue & 0xFF00) >> 8);
    vals[1] = (byte)(WordValue & 0x00FF);

    str = BitConverter.ToString(vals).Replace("-", "");
    return str;
}

string DWordToHexString(UInt32 DWordValue)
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
string ByteToHexString(Byte ByteValue)
{
    string str;

    byte[] vals = { 0x00 };
    vals[0] = (byte)((ByteValue));
    str = BitConverter.ToString(vals).Replace("-", "");
    return str;
}


Byte HexToByte(string HexValue)
{
    Byte i;
    try
    {
        i = Byte.Parse(HexValue, NumberStyles.HexNumber);
    }
    catch (Exception ee)
    {
        MessageBox.Show(ee.Message);
        i = 0;
    }

    return i;
}
UInt16 HexToWord(string HexValue)
{
    UInt16 i;
    try
    {
        i = UInt16.Parse(HexValue, NumberStyles.HexNumber);
    }
    catch (Exception ee)
    {
        MessageBox.Show(ee.Message);
        i = 0;
    }

    return i;
}

UInt32 HexToDWord(string HexValue)
{
    UInt32 i;
    i = UInt32.Parse(HexValue, NumberStyles.HexNumber);

    return i;
}