package com.veil.image;

import com.veil.exception.InvalidCarrierException;
import org.springframework.stereotype.Service;

import javax.imageio.ImageIO;
import java.awt.Graphics2D;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;

import java.util.concurrent.Semaphore;

@Service
public class ImageProcessingService {

    private final ImageValidator imageValidator;
    private final CapacityCalculator capacityCalculator;

    public ImageProcessingService(ImageValidator imageValidator, CapacityCalculator capacityCalculator) {
        this.imageValidator = imageValidator;
        this.capacityCalculator = capacityCalculator;
    }

    public BufferedImage readSupportedImage(byte[] imageBytes, String filename) {
        imageValidator.validateImageBytes(imageBytes);

        BufferedImage image;
        // Read metadata and enforce dimensions BEFORE allocating a decoded raster.
        try (var input = ImageIO.createImageInputStream(new ByteArrayInputStream(imageBytes))) {
            var readers = ImageIO.getImageReaders(input);
            if (!readers.hasNext()) throw new InvalidCarrierException("No PNG/BMP image reader available");
            var reader = readers.next();
            try {
                reader.setInput(input, true, true);
                imageValidator.validateDimensions(reader.getWidth(0), reader.getHeight(0));
                image = reader.read(0);
            } finally {
                reader.dispose();
            }
        } catch (IOException e) {
            throw new InvalidCarrierException("Failed to read image stream", e);
        }

        if (image == null) {
            throw new InvalidCarrierException("Carrier image could not be decoded. Ensure it is a valid PNG or BMP file.");
        }

        imageValidator.validateDimensions(image);
        return normalizeImage(image);
    }

    public BufferedImage normalizeImage(BufferedImage source) {
        boolean hasAlpha = source.getColorModel().hasAlpha();
        int targetType = hasAlpha ? BufferedImage.TYPE_INT_ARGB : BufferedImage.TYPE_INT_RGB;

        if (source.getType() == targetType) {
            return source;
        }

        BufferedImage normalized = new BufferedImage(source.getWidth(), source.getHeight(), targetType);
        // Row copies preserve RGB values even when alpha is zero.
        int[] row = new int[source.getWidth()];
        for (int y = 0; y < source.getHeight(); y++) {
            source.getRGB(0, y, source.getWidth(), 1, row, 0, source.getWidth());
            normalized.setRGB(0, y, source.getWidth(), 1, row, 0, source.getWidth());
        }
        return normalized;
    }

    public byte[] writePng(BufferedImage image) {
        if (image == null) {
            throw new InvalidCarrierException("Image to write cannot be null");
        }
        try (ByteArrayOutputStream baos = new ByteArrayOutputStream()) {
            boolean success = ImageIO.write(image, "PNG", baos);
            if (!success) {
                throw new InvalidCarrierException("No suitable PNG writer found in Java ImageIO");
            }
            return baos.toByteArray();
        } catch (IOException e) {
            throw new InvalidCarrierException("Failed to encode image to PNG format: " + e.getMessage(), e);
        }
    }

    public ImageInspectionReport inspectImage(byte[] imageBytes, String filename) {
        BufferedImage image = readSupportedImage(imageBytes, filename);
        int width = image.getWidth();
        int height = image.getHeight();
        boolean hasAlpha = image.getColorModel().hasAlpha();
        int colorDepthBits = image.getColorModel().getPixelSize();
        long rawCapacity = capacityCalculator.calculateRawCapacityBytes(width, height);
        long usableCapacity = capacityCalculator.calculateUsableCapacityBytes(width, height, null);

        String format = imageBytes[0] == 0x42 && imageBytes[1] == 0x4d ? "BMP" : "PNG";

        return new ImageInspectionReport(
                filename,
                imageBytes.length,
                width,
                height,
                ((long) width) * height,
                format,
                hasAlpha ? "ARGB" : "RGB",
                hasAlpha,
                colorDepthBits,
                "Keyed-scatter RGB LSB (default), sequential LSB, experimental DCT",
                rawCapacity,
                usableCapacity,
                "Lossless format required. Transformations like JPEG compression, resizing, or cropping will destroy embedded LSB payloads."
        );
    }

    public record ImageInspectionReport(
            String filename,
            long fileSizeBytes,
            int width,
            int height,
            long pixelCount,
            String detectedFormat,
            String colorModel,
            boolean hasAlphaChannel,
            int colorDepthBits,
            String supportedEmbeddingMethod,
            long rawCapacityBytes,
            long usableCapacityBytes,
            String formatLimitations
    ) {}
}
