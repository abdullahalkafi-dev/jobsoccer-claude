import { Worker } from "worker_threads";

/**
 * iPhone / iPad photos can arrive as HEIC. The image library (sharp) cannot decode HEIC, so those
 * files are first converted to JPEG here and then go through the normal picture processing.
 *
 * The conversion is pure JavaScript (heic-convert) and takes a few seconds, so it runs in its own
 * worker thread (the API keeps answering other requests), one picture at a time, with a time limit.
 */

const CONVERT_TIMEOUT_MS = 60_000;
const WORKER_MEMORY_LIMIT_MB = 1024;
const JPEG_QUALITY = 0.9;

/** Brand names found in the "ftyp" box of HEIC / HEIF files (iPhones use heic, mif1 or msf1 together with heic). */
const HEIF_BRANDS = new Set(["heic", "heix", "hevc", "hevx", "heim", "heis", "hevm", "hevs", "mif1", "msf1"]);

/**
 * True when the bytes start like an ISO media file (ftyp box) that lists a HEIF brand.
 * The content decides, never the file name or the type the browser sent.
 * AVIF files also use "mif1" but list "avif", which sharp reads itself, so a file with the "avif" brand is not HEIC.
 */
export const looksLikeHeif = (head: Buffer): boolean => {
  if (head.length < 16 || head.toString("latin1", 4, 8) !== "ftyp") return false;
  const boxSize = Math.min(head.readUInt32BE(0), head.length);
  const brands: string[] = [head.toString("latin1", 8, 12)];
  for (let offset = 16; offset + 4 <= boxSize; offset += 4) brands.push(head.toString("latin1", offset, offset + 4));
  if (brands.includes("avif") || brands.includes("avis")) return false;
  return brands.some((brand) => HEIF_BRANDS.has(brand));
};

// Runs inside the worker thread (as text, so it works the same from src and from dist)
const WORKER_SOURCE = `
const { parentPort, workerData } = require("worker_threads");
(async () => {
  try {
    const convert = require(workerData.modulePath);
    const out = await convert({ buffer: workerData.input, format: "JPEG", quality: workerData.quality });
    const bytes = Buffer.from(out);
    parentPort.postMessage({ ok: true, bytes });
  } catch (error) {
    parentPort.postMessage({ ok: false, message: String((error && error.message) || error) });
  }
})();
`;

const runWorker = (input: Buffer): Promise<Buffer> =>
  new Promise((resolve, reject) => {
    const worker = new Worker(WORKER_SOURCE, {
      eval: true,
      workerData: { modulePath: require.resolve("heic-convert"), input, quality: JPEG_QUALITY },
      resourceLimits: { maxOldGenerationSizeMb: WORKER_MEMORY_LIMIT_MB },
    });
    let finished = false;
    const finish = (action: () => void) => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      void worker.terminate();
      action();
    };
    const timer = setTimeout(() => finish(() => reject(new Error("HEIC conversion timed out"))), CONVERT_TIMEOUT_MS);
    worker.once("message", (message: { ok: boolean; bytes?: Uint8Array; message?: string }) =>
      finish(() =>
        message.ok && message.bytes ? resolve(Buffer.from(message.bytes)) : reject(new Error(message.message || "HEIC conversion failed"))
      )
    );
    worker.once("error", (error) => finish(() => reject(error)));
    worker.once("exit", (code) => finish(() => reject(new Error(`HEIC worker stopped (code ${code})`))));
  });

// One conversion at a time, so several uploads at once cannot use up the server memory
let queue: Promise<unknown> = Promise.resolve();

/** Convert a HEIC / HEIF picture to JPEG bytes. Rejects when the file cannot be decoded. */
export const convertHeicToJpeg = (input: Buffer): Promise<Buffer> => {
  const job = queue.then(() => runWorker(input));
  queue = job.catch(() => undefined);
  return job;
};
