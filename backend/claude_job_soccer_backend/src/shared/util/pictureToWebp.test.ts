import fs from "fs";
import os from "os";
import path from "path";
import sharp from "sharp";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { looksLikeHeif } from "./heicConverter";
import { convertPictureToWebp } from "./pictureToWebp";

// A real HEIC photo is not kept in the repository. Point HEIC_SAMPLE at one to run the HEIC conversion test.
const HEIC_SAMPLE = process.env.HEIC_SAMPLE;

const ftyp = (major: string, ...compatible: string[]): Buffer => {
  const brands = [major, "\0\0\0\0", ...compatible];
  const body = Buffer.concat(brands.map((b) => Buffer.from(b, "latin1")));
  const head = Buffer.alloc(8);
  head.writeUInt32BE(8 + body.length, 0);
  head.write("ftyp", 4, "latin1");
  return Buffer.concat([head, body, Buffer.alloc(32)]);
};

describe("looksLikeHeif", () => {
  it("accepts the brands iPhones and iPads use", () => {
    expect(looksLikeHeif(ftyp("heic"))).toBe(true);
    expect(looksLikeHeif(ftyp("mif1", "heic"))).toBe(true);
    expect(looksLikeHeif(ftyp("msf1", "hevc"))).toBe(true);
  });
  it("does not take AVIF (sharp reads it) or other files for HEIC", () => {
    expect(looksLikeHeif(ftyp("avif", "mif1"))).toBe(false);
    expect(looksLikeHeif(ftyp("mif1", "avif"))).toBe(false);
    expect(looksLikeHeif(ftyp("isom", "mp41"))).toBe(false);
    expect(looksLikeHeif(Buffer.from("not a picture at all, just some text"))).toBe(false);
    expect(looksLikeHeif(Buffer.alloc(0))).toBe(false);
    expect(looksLikeHeif(Buffer.from([0xff, 0xd8, 0xff, 0xe0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0, 0]))).toBe(false);
  });
});

describe("convertPictureToWebp", () => {
  let dir: string;
  beforeAll(() => {
    dir = fs.mkdtempSync(path.join(os.tmpdir(), "pic-"));
  });
  afterAll(() => {
    try {
      fs.rmSync(dir, { recursive: true, force: true });
    } catch {
      // Windows can keep a picture file locked for a moment; the temp folder is cleaned by the system later
    }
  });

  const makeRaw = (width: number, height: number) =>
    sharp({ create: { width, height, channels: 3, background: { r: 200, g: 30, b: 30 } } });

  it("converts JPEG and PNG as before and resizes wide pictures to 1024 px", async () => {
    for (const [name, make] of [
      ["a.jpg", () => makeRaw(2000, 1000).jpeg().toBuffer()],
      ["b.png", () => makeRaw(400, 300).png().toBuffer()],
    ] as const) {
      const input = path.join(dir, name);
      fs.writeFileSync(input, await make());
      const output = path.join(dir, name + ".webp");
      await convertPictureToWebp(input, output);
      const meta = await sharp(output).metadata();
      expect(meta.format).toBe("webp");
      expect(meta.width).toBe(name === "a.jpg" ? 1024 : 400);
    }
  });

  it("still reads AVIF through sharp (not through the HEIC converter)", async () => {
    const input = path.join(dir, "c.avif");
    fs.writeFileSync(input, await makeRaw(300, 200).avif().toBuffer());
    const output = path.join(dir, "c.webp");
    await convertPictureToWebp(input, output);
    expect((await sharp(output).metadata()).format).toBe("webp");
  });

  it("rejects a file that is not a picture and writes nothing", async () => {
    const input = path.join(dir, "d.tmp");
    fs.writeFileSync(input, Buffer.alloc(5000, 7));
    const output = path.join(dir, "d.webp");
    await expect(convertPictureToWebp(input, output)).rejects.toThrow();
    expect(fs.existsSync(output)).toBe(false);
  });

  it("rejects a file that looks like HEIC but is broken, without hanging", async () => {
    const input = path.join(dir, "e.tmp");
    fs.writeFileSync(input, ftyp("heic"));
    await expect(convertPictureToWebp(input, path.join(dir, "e.webp"))).rejects.toThrow();
  }, 30_000);

  it.skipIf(!HEIC_SAMPLE || !fs.existsSync(HEIC_SAMPLE))("converts a real HEIC photo to WebP", async () => {
    const input = path.join(dir, "f.tmp");
    fs.copyFileSync(HEIC_SAMPLE as string, input);
    const output = path.join(dir, "f.webp");
    await convertPictureToWebp(input, output);
    const meta = await sharp(output).metadata();
    expect(meta.format).toBe("webp");
    expect(meta.width).toBeGreaterThan(0);
    expect(meta.width).toBeLessThanOrEqual(1024);
  }, 120_000);
});
