package com.veil.fec;

import com.veil.exception.PayloadCorruptedException;
import org.junit.jupiter.api.Test;
import java.nio.ByteBuffer;
import static org.junit.jupiter.api.Assertions.*;

class FecFramingTest {
    @Test void hostileOriginalLengthIsRejectedBeforeLargeAllocation() {
        byte[] hostile = ByteBuffer.allocate(6).putInt(Integer.MAX_VALUE).putShort((short)1).array();
        assertThrows(PayloadCorruptedException.class,()->new ReedSolomonCodec().decode(hostile,FecMode.BALANCED));
    }
    @Test void alteredBlockFramingAndTrailingDataAreRejected() {
        var codec=new ReedSolomonCodec();byte[] data=codec.encode(new byte[250],FecMode.BALANCED);
        data[6]=0x7f;data[7]=(byte)0xff;
        assertThrows(PayloadCorruptedException.class,()->codec.decode(data,FecMode.BALANCED));
        byte[] valid=codec.encode(new byte[250],FecMode.HIGH);
        assertThrows(PayloadCorruptedException.class,()->codec.decode(java.util.Arrays.copyOf(valid,valid.length+1),FecMode.HIGH));
    }
}
