import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { verifyAdminPassword } from "@/core/admin/session";
import {
  detectImageTypeFromBytes,
  getImageDimensions,
  isAllowedUploadMeta,
} from "@/core/payments/config";

describe("payment proof & admin env auth", () => {
  it("detects PNG, JPEG, and WEBP from magic bytes and rejects fake files", () => {
    const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a, 0, 0, 0, 0]);
    const jpg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0]);
    const webp = new Uint8Array([
      0x52, 0x49, 0x46, 0x46, 0, 0, 0, 0, 0x57, 0x45, 0x42, 0x50,
    ]);
    const fake = new Uint8Array([0x3c, 0x73, 0x63, 0x72, 0x69, 0x70, 0x74, 0x3e, 0, 0, 0, 0]);

    assert.equal(detectImageTypeFromBytes(png)?.ext, "png");
    assert.equal(detectImageTypeFromBytes(jpg)?.ext, "jpg");
    assert.equal(detectImageTypeFromBytes(webp)?.ext, "webp");
    assert.equal(detectImageTypeFromBytes(fake), null);
    assert.equal(isAllowedUploadMeta("bukti.png", "image/png"), true);
    assert.equal(isAllowedUploadMeta("shell.php.png", "image/png"), true); // still verified by magic bytes
    assert.equal(isAllowedUploadMeta("xss.svg", "image/svg+xml"), false);
    assert.equal(isAllowedUploadMeta("payload.php", "application/x-php"), false);
  });

  it("parses PNG dimensions from IHDR header to block decompression bombs", () => {
    const pngHeader = new Uint8Array(24);
    pngHeader.set([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a], 0);
    const view = new DataView(pngHeader.buffer);
    view.setUint32(16, 1080, false);
    view.setUint32(20, 1920, false);
    const dims = getImageDimensions(pngHeader, "png");
    assert.deepEqual(dims, { width: 1080, height: 1920 });
  });

  it("verifies ADMIN_PASSWORD from env in constant time", () => {
    const prev = process.env.ADMIN_PASSWORD;
    process.env.ADMIN_PASSWORD = "SuperSecretAdminPassword123!";
    try {
      assert.equal(verifyAdminPassword("SuperSecretAdminPassword123!"), true);
      assert.equal(verifyAdminPassword("wrong-password"), false);
      assert.equal(verifyAdminPassword(""), false);
    } finally {
      if (prev === undefined) delete process.env.ADMIN_PASSWORD;
      else process.env.ADMIN_PASSWORD = prev;
    }
  });
});
