package com.veil.image;

import com.veil.crypto.CryptoConstants;
import com.veil.fec.FecMode;
import com.veil.steganography.StegoConstants;
import org.springframework.stereotype.Component;
import java.nio.charset.StandardCharsets;

/** Exact envelope, plaintext, GCM and FEC sizing shared by preflight and execution. */
@Component
public class CapacityCalculator {
    public static final int BASE_OVERHEAD_BYTES = StegoConstants.ENVELOPE_HEADER_SIZE_BYTES + 16 + 8;

    public record CapacityEvaluation(int width, int height, long pixelCount, int availableChannels,
            long rawCapacityBytes, long envelopeOverheadBytes, long usableCapacityBytes,
            long payloadBytes, long estimatedTotalRequiredBytes, long remainingBytes,
            double utilizationPercentage, String status) {}

    public long calculateRawCapacityBytes(int width, int height) {
        return width <= 0 || height <= 0 ? 0 : (long) width * height * 3 / 8;
    }

    public long calculateStrategyCapacityBytes(int width, int height, byte strategy) {
        if (strategy < 1 || strategy > 3) throw new IllegalArgumentException("Unsupported embedding strategy");
        long rgbCapacity = calculateRawCapacityBytes(width, height);
        if (strategy != CryptoConstants.STRATEGY_DCT_CODE) return rgbCapacity;
        if (rgbCapacity < 44 || width < 8 || height < 8) return 0;
        // DCT stores only the body in coefficients; its header is spatial.
        return 44 + (long) (width / 8) * (height / 8) * 4 / 8;
    }

    public long calculateOverheadBytes(String filename) {
        return BASE_OVERHEAD_BYTES + filenameLength(filename);
    }

    private int filenameLength(String filename) {
        return filename == null ? 0 : filename.getBytes(StandardCharsets.UTF_8).length;
    }

    public long requiredBytes(long payloadBytes, String filename, byte fecMode) {
        if (payloadBytes < 0 || payloadBytes > Integer.MAX_VALUE - 65560L)
            throw new IllegalArgumentException("Invalid payload size");
        FecMode mode = FecMode.fromCode(fecMode);
        long encrypted = payloadBytes + filenameLength(filename) + 8 + 16;
        if (mode == FecMode.NONE) return 44 + encrypted;
        int dataPerBlock = 255 - mode.getParityBytes();
        long blocks = (encrypted + dataPerBlock - 1) / dataPerBlock;
        return 44 + 6 + encrypted + blocks * (2 + mode.getParityBytes());
    }

    private long maximumPayload(long raw, String filename, byte fecMode) {
        if (requiredBytes(0, filename, fecMode) > raw) return 0;
        long low = 0, high = raw;
        while (low < high) {
            long mid = (low + high + 1) / 2;
            if (requiredBytes(mid, filename, fecMode) <= raw) low = mid;
            else high = mid - 1;
        }
        return low;
    }

    public long calculateUsableCapacityBytes(int width, int height, String filename) {
        return maximumPayload(calculateRawCapacityBytes(width, height), filename, CryptoConstants.FEC_MODE_BALANCED);
    }

    public CapacityEvaluation evaluateCapacity(int width, int height, long payloadBytes, String filename) {
        return evaluateCapacity(width, height, payloadBytes, filename, CryptoConstants.FEC_MODE_NONE);
    }

    public CapacityEvaluation evaluateCapacity(int width, int height, long payloadBytes, String filename, byte fecMode) {
        return evaluateCapacity(width, height, payloadBytes, filename, fecMode, CryptoConstants.STRATEGY_KEYED_SCATTER_CODE);
    }

    public CapacityEvaluation evaluateCapacity(int width, int height, long payloadBytes, String filename,
                                               byte fecMode, byte strategy) {
        long raw = calculateStrategyCapacityBytes(width, height, strategy);
        long required = requiredBytes(payloadBytes, filename, fecMode);
        double utilization = raw == 0 ? 0 : Math.round(10000.0 * required / raw) / 100.0;
        return new CapacityEvaluation(width, height, (long) width * height, 3, raw, required - payloadBytes,
                maximumPayload(raw, filename, fecMode), payloadBytes, required, raw - required,
                utilization, required > raw ? "INSUFFICIENT" : utilization >= 80 ? "NEAR_CAPACITY" : "SUFFICIENT");
    }
}
