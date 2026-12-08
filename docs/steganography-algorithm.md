# Embedding algorithms

Sequential LSB (1): row-major RGB channels, excluding alpha. A changed channel differs by at most one. Keyed scatter (2, default): sequential public header, then password-derived six-round Feistel/cycle-walking permutation of remaining channels. The permutation avoids a full coordinate array; complete processing still requires raster/payload memory.

DCT (3, experimental): four selected luminance coefficients per 8x8 block with quantization step 14, reconstructed to PNG. Header remains in spatial LSBs. This is not a JPEG-stream/recompression-resistant implementation. Its body capacity is floor(floor(width/8)*floor(height/8)/2) bytes; the public header uses spatial channels separately.

Spatial raw capacity is floor(width*height*3/8). Let P be content bytes, F UTF-8 filename bytes, and M=P+F+24 (plaintext framing plus GCM tag). Total v3 sizes:

```text
none:     44 + M
balanced: 44 + 6 + M + 18 * ceil(M/239)
high:     44 + 6 + M + 34 * ceil(M/223)
```

Both frontend and backend use these exact costs. The maximum usable payload is found against the selected strategy's capacity. Backend execution validates again before deriving keys or embedding.

Encoding writes/reopens the PNG, checks extracted encoded ciphertext, decodes FEC, authenticates/decrypts and compares plaintext. Image differences report MSE, PSNR, changed pixels and mask. These are fidelity measurements, not steganalysis proof.

Dual mode uses independent even/odd channel partitions of the same LSB plane, not separate bit planes. Each has separate keys and roughly half the available channels. Preserving RGB under transparent alpha is necessary for backend copies. Browser embedding requires opaque carriers because Canvas may discard transparent RGB during PNG serialization.
