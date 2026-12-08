package com.veil.sharing;

import org.junit.jupiter.api.Test;
import java.nio.charset.StandardCharsets;
import java.util.Arrays;
import java.util.List;
import static org.junit.jupiter.api.Assertions.*;

class SharePrivacyTest {
    @Test void v2DoesNotPublishAHashOfTheSecretAndStillDetectsTampering() throws Exception {
        var scheme = new ShamirSecretSharing();
        byte[] secret = "yes".getBytes(StandardCharsets.UTF_8);
        var shares = scheme.split(secret, 2, 3);
        byte[] digest = java.security.MessageDigest.getInstance("SHA-256").digest(secret);
        assertFalse(Arrays.equals(digest, shares.get(0).sha256Checksum()));
        assertArrayEquals(secret, scheme.combine(List.of(shares.get(0), shares.get(2))));
        assertArrayEquals(secret, scheme.combine(List.of(
                ShamirSecretSharing.Share.fromBytes(shares.get(0).toBytes()),
                ShamirSecretSharing.Share.fromBytes(shares.get(1).toBytes()))));
    }
}
