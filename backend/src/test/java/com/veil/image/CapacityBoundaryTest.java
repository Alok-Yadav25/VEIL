package com.veil.image;

import com.veil.fec.*;
import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import static org.junit.jupiter.api.Assertions.*;

class CapacityBoundaryTest {
    private final CapacityCalculator calculator = new CapacityCalculator();
    @Test void estimatesMatchTheActualFecCodecAtEveryBlockBoundary() {
        var codec = new ReedSolomonCodec();
        for (byte mode : new byte[]{0,1,2}) for (int bytes : new int[]{1,199,200,215,216,223,239,240,65542}) {
            String filename = "report-你好.bin";
            int encrypted = bytes + filename.getBytes(StandardCharsets.UTF_8).length + 24;
            assertEquals(44L + codec.calculateEncodedLength(encrypted,FecMode.fromCode(mode)),
                    calculator.requiredBytes(bytes,filename,mode));
        }
    }
    @Test void usableCapacityIsTheActualLargestFittingPayloadForEveryStrategy() {
        for (byte strategy : new byte[]{1,2,3}) for (byte fec : new byte[]{0,1,2}) {
            var eval=calculator.evaluateCapacity(512,512,1,"document.bin",fec,strategy);
            long max=eval.usableCapacityBytes();
            assertTrue(calculator.requiredBytes(max,"document.bin",fec)<=eval.rawCapacityBytes());
            assertTrue(calculator.requiredBytes(max+1,"document.bin",fec)>eval.rawCapacityBytes());
        }
    }
}
