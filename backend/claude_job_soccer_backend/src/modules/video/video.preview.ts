import { execFile } from "child_process";
import { randomUUID } from "crypto";
import fs from "fs";
import path from "path";
import { promisify } from "util";
import { enqueueJob } from "../../shared/ai/queue/aiQueue";
import { CAPTION_LANGS, TCaptionPaths } from "../../shared/ai/captions/captionTracks";
import { appEvents } from "../../shared/events/appEvents";
import { logger } from "../../shared/logger/logger";
import { getLocalCopy, persistUploadedFiles } from "../../shared/storage";
import { storageConfig } from "../../shared/storage/storage.config";
import { getProfileEntry } from "../profile/profile.registry";
import { User } from "../user/user.model";
import { PREVIEW_SECONDS, TProfileVideo } from "./video.constant";

/**
 * The 60-second preview (client, 29 Dec 2026): a signed-in user without access sees only the first
 * minute. The preview is its own file with a random name, so it never gives away the address of the
 * full video. It is not an entry of `videos`, so the AI and the Profile Quality Score do not see it.
 */

const execFileAsync = promisify(execFile);

export const buildPreviewArgs = (input: string, output: string): string[] => [
  "-y",
  "-i", input,
  "-t", String(PREVIEW_SECONDS),
  "-vf", "scale=w='min(1280,iw)':h='min(1280,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2",
  // Two threads: the server also serves the sites
  "-threads", "2",
  "-c:v", "libx264", "-preset", "veryfast", "-crf", "26", "-pix_fmt", "yuv420p",
  "-c:a", "aac", "-b:a", "96k",
  "-map_metadata", "-1",
  "-movflags", "+faststart",
  output,
];

const toSeconds = (time: string): number => time.split(":").reduce((total, part) => total * 60 + Number(part), 0);

/** Captions of the first minute only: the full file would give away everything that is said later. */
export const trimVtt = (vtt: string, maxSeconds: number = PREVIEW_SECONDS): string => {
  const blocks = vtt.replace(/\r\n/g, "\n").split(/\n{2,}/);
  const kept = blocks.filter((block) => {
    const start = block.match(/(?:^|\n)((?:\d+:)?\d{2}:\d{2}[.,]\d{3})\s+-->/);
    return !!start && toSeconds(start[1].replace(",", ".")) < maxSeconds;
  });
  return ["WEBVTT", ...kept.map((block) => block.trim())].join("\n\n") + "\n";
};

/** Old records hold the full server address ("http://host:8000/videos/x.mov"); the file is "videos/x.mov". */
export const storedKey = (url: string): string => url.replace(/^https?:\/\/[^/]+\//i, "");

const uploadsPath = (key: string): string => path.join(storageConfig.localRoot, key);

/** Write one stored caption file cut to the first minute. Returns its path, or undefined when it cannot be read. */
const trimCaptionFile = async (source: string, name: string): Promise<string | undefined> => {
  try {
    const copy = await getLocalCopy(source);
    try {
      const text = trimVtt(await fs.promises.readFile(copy.path, "utf8"));
      const key = `captions/${name}`;
      await fs.promises.mkdir(path.dirname(uploadsPath(key)), { recursive: true });
      await fs.promises.writeFile(uploadsPath(key), text, "utf8");
      await persistUploadedFiles([uploadsPath(key)]);
      return key;
    } finally {
      copy.release();
    }
  } catch (error: any) {
    logger.warn(`Preview captions skipped (${source})`, { error: error.message });
    return undefined;
  }
};

/**
 * Make (or complete) the preview of one video: the clip when there is none yet, and the captions that
 * exist by now. Safe to run again. Does nothing when the video was replaced or removed meanwhile.
 */
export const createPreview = async (userId: string, videoRef: string): Promise<boolean> => {
  const user = await User.findById(userId).lean();
  if (!user?.profileId) return false;
  const entry = getProfileEntry(user.userType, user.role);
  if (!entry) return false;
  const profile: any = await entry.model.findById(user.profileId).lean();
  // By id, or by file for old records that were saved without one
  const video: TProfileVideo | undefined = profile?.videos?.find((v: any) => (v._id && String(v._id) === videoRef) || v.url === videoRef);
  if (!video?.url) return false;

  const changes: Record<string, unknown> = {};
  let name = video.previewUrl ? path.basename(video.previewUrl, ".mp4") : "";
  if (!name) {
    name = `preview-${randomUUID()}`;
    const key = `videos/${name}.mp4`;
    const source = await getLocalCopy(storedKey(video.url));
    try {
      await execFileAsync("ffmpeg", buildPreviewArgs(source.path, uploadsPath(key)), { timeout: 10 * 60 * 1000 });
    } catch (error) {
      await fs.promises.unlink(uploadsPath(key)).catch(() => undefined);
      throw error;
    } finally {
      source.release();
    }
    await persistUploadedFiles([uploadsPath(key)]);
    changes["videos.$.previewUrl"] = key;
  }

  const sources: TCaptionPaths = { ...((video.captions as TCaptionPaths) ?? {}) };
  if (!sources.en && video.captionsUrl) sources.en = video.captionsUrl;
  for (const lang of CAPTION_LANGS) {
    if (!sources[lang]) continue;
    const key = await trimCaptionFile(sources[lang]!, `${name}.${lang}.vtt`);
    if (key) changes[`videos.$.previewCaptions.${lang}`] = key;
  }

  if (Object.keys(changes).length === 0) return false;
  // Matched on the file as well: a video replaced while ffmpeg ran must not get the old preview
  const result = await entry.model.updateOne(
    { _id: user.profileId, videos: { $elemMatch: { url: video.url } } },
    { $set: changes }
  );
  return result.modifiedCount > 0;
};

/** Queue the preview after an upload, and again when captions arrive. */
export const registerPreviewListeners = (): void => {
  appEvents.on("video.uploaded", async ({ userId, videoId }) => {
    await enqueueJob("videoPreview", { id: videoId, userId }, { jobId: `preview-${videoId}` });
  });
  appEvents.on("video.captions", async ({ userId, videoId }) => {
    // A new id each time: a running job may have started before these captions existed
    await enqueueJob("videoPreview", { id: videoId, userId }, { jobId: `preview-${videoId}-${Date.now()}` });
  });
};
