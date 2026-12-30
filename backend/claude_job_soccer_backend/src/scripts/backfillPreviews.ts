/**
 * Make the 60-second preview of videos uploaded before previews existed. Only adds preview files and
 * fields; originals are not touched. Safe to run again (videos with a preview are skipped).
 *
 *   node dist/scripts/backfillPreviews.js --dry-run
 *   node dist/scripts/backfillPreviews.js
 */
import mongoose from "mongoose";
import config from "../config";
import { createPreview } from "../modules/video/video.preview";
import { CandidateRole, UserType } from "../modules/user/user.interface";
import { getProfileEntry } from "../modules/profile/profile.registry";
import { User } from "../modules/user/user.model";

const main = async () => {
  const dryRun = process.argv.includes("--dry-run");
  await mongoose.connect(config.database_url as string);
  const users = await User.find({ userType: UserType.CANDIDATE, profileId: { $exists: true, $ne: null }, isDeleted: { $ne: true } })
    .select("userType role profileId")
    .lean();

  let made = 0;
  let waiting = 0;
  let failed = 0;
  for (const user of users) {
    if (!Object.values(CandidateRole).includes(user.role as CandidateRole)) continue;
    const entry = getProfileEntry(user.userType, user.role);
    const profile: any = entry ? await entry.model.findById(user.profileId).select("videos").lean() : null;
    for (const video of profile?.videos ?? []) {
      if (!video.url || video.previewUrl) continue;
      if (dryRun) {
        waiting += 1;
        continue;
      }
      try {
        if (await createPreview(String(user._id), video._id ? String(video._id) : video.url)) made += 1;
      } catch (error: any) {
        failed += 1;
        console.error(`Preview failed for ${video.url}: ${error.message?.split("\n")[0]}`);
      }
    }
  }
  console.log(dryRun ? `${waiting} video(s) need a preview` : `${made} preview(s) made, ${failed} failed`);
  await mongoose.disconnect();
};

main().catch(async (error) => {
  console.error(error);
  await mongoose.disconnect();
  process.exit(1);
});
