import fs from "fs";
import sharp from "sharp";
import { convertHeicToJpeg, looksLikeHeif } from "./heicConverter";

/** Resize a picture to 1024 px wide at most and save it as WebP. */
const renderWebp = async (source: string | Buffer, newFilePath: string): Promise<void> => {
  const metadata = await sharp(source).metadata();
  const pipeline = (metadata.width ?? 0) > 1024 ? sharp(source).resize({ width: 1024 }) : sharp(source);
  await pipeline.webp({ quality: 40, effort: 2, nearLossless: false }).toFile(newFilePath);
};

/**
 * Picture to WebP. Normal pictures go straight through sharp. When sharp cannot read the file and the content
 * is HEIC/HEIF (iPhone and iPad photos), the file is converted to JPEG first (see heicConverter.ts).
 * Any other unreadable file throws the original error.
 */
export const convertPictureToWebp = async (inputFilePath: string, newFilePath: string): Promise<void> => {
  try {
    await renderWebp(inputFilePath, newFilePath);
  } catch (error) {
    const handle = await fs.promises.open(inputFilePath, "r");
    const head = Buffer.alloc(64);
    let bytesRead = 0;
    try {
      ({ bytesRead } = await handle.read(head, 0, 64, 0));
    } finally {
      await handle.close();
    }
    if (!looksLikeHeif(head.subarray(0, bytesRead))) throw error;
    const jpeg = await convertHeicToJpeg(await fs.promises.readFile(inputFilePath));
    await renderWebp(jpeg, newFilePath);
  }
};
