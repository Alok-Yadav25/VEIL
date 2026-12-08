package com.veil.controller;

import tools.jackson.databind.ObjectMapper;
import com.veil.image.*;
import com.veil.config.VeilProperties;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.webmvc.test.autoconfigure.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.mock.web.MockMultipartFile;
import org.springframework.test.web.servlet.MockMvc;
import java.awt.image.BufferedImage;
import java.io.ByteArrayOutputStream;
import javax.imageio.ImageIO;
import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.*;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
@AutoConfigureMockMvc
class RequestIsolationTest {
    @Autowired MockMvc mvc;
    @Autowired ObjectMapper mapper;
    private byte[] png() throws Exception {
        var out=new ByteArrayOutputStream();ImageIO.write(new BufferedImage(100,100,BufferedImage.TYPE_INT_RGB),"png",out);return out.toByteArray();
    }
    @Test void historyCannotBeReadOrDeletedByAnotherSession() throws Exception {
        var alice=new MockHttpSession(); var bob=new MockHttpSession();
        var result=mvc.perform(multipart("/api/v1/steganography/encode/text")
                .file(new MockMultipartFile("image","test.png","image/png",png()))
                .param("message","private history test").param("password","test passphrase").session(alice))
                .andExpect(status().isOk()).andReturn();
        String id=mapper.readTree(result.getResponse().getContentAsString()).get("operationId").asText();
        mvc.perform(get("/api/v1/history/"+id).session(alice)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/history/"+id).session(bob)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/history/"+id).session(bob)).andExpect(status().isNotFound());
        mvc.perform(delete("/api/v1/history").session(bob)).andExpect(status().isOk());
        mvc.perform(get("/api/v1/history/"+id).session(alice)).andExpect(status().isOk());
    }
    @Test void malformedOptionsReturn400AndUntrustedOriginIsRejected() throws Exception {
        mvc.perform(multipart("/api/v1/steganography/encode/text")
                .file(new MockMultipartFile("image","test.png","image/png",png()))
                .param("message","test").param("password","pass").param("strategyCode","99"))
                .andExpect(status().isBadRequest());
        mvc.perform(get("/api/v1/history").header("Origin","https://untrusted.example"))
                .andExpect(status().isForbidden());
        mvc.perform(get("/api/v1/not-a-route")).andExpect(status().isNotFound());
        mvc.perform(post("/api/v1/health")).andExpect(status().isMethodNotAllowed());
        mvc.perform(get("/api/v1/history").param("limit","not-a-number"))
                .andExpect(status().isBadRequest());
    }
    @Test void oversizedRasterIsRejectedFromMetadataBeforeDecode() throws Exception {
        byte[] bytes=png();
        java.nio.ByteBuffer.wrap(bytes).putInt(16,1000000);
        var service=new ImageProcessingService(new ImageValidator(new VeilProperties()),new CapacityCalculator());
        assertThrows(com.veil.exception.InvalidCarrierException.class,()->service.readSupportedImage(bytes,"huge.png"));
    }
}
