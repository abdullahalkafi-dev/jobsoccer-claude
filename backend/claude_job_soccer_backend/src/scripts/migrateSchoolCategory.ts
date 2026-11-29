/**
 * One-time clean-up for the High School and College/University player Category (client round 4, 2026-11-29).
 * The Category used to be free text; it is now a drop down (U15, U16, U17, U18).
 *
 *   node dist/scripts/migrateSchoolCategory.js                       dry run: only lists what would change
 *   node dist/scripts/migrateSchoolCategory.js --apply --confirm-db <database name>
 *   node dist/scripts/migrateSchoolCategory.js --restore <backup file>   undo a previous --apply
 *
 * Meant for the TEST data on staging (jobsoccer_dev): a filled-in category that is not one of the four options
 * gets a random valid one. Empty categories stay empty (the field is optional). Nothing else is touched.
 * --apply first writes the old values to ./logs/school-category-migration-*.json. Safe to run twice.
 */
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import config from "../config";

const COLLECTIONS = ["highschoolcans", "collegeoruniversitycans"];
const OPTIONS = ["U15", "U16", "U17", "U18"];

type TPlan = { collection: string; _id: mongoose.Types.ObjectId; from: string; to: string };

const arg = (name: string): string | undefined => {
  const i = process.argv.indexOf(name);
  return i >= 0 ? process.argv[i + 1] : undefined;
};
const has = (name: string) => process.argv.includes(name);

const main = async () => {
  if (!config.database_url) throw new Error("DATABASE_URL is not set");
  await mongoose.connect(config.database_url);
  const db = mongoose.connection.db!;
  const dbName = mongoose.connection.name;
  console.log(`Connected: host=${mongoose.connection.host} database=${dbName}`);

  const restoreFile = arg("--restore");
  if (restoreFile) {
    const backup = JSON.parse(fs.readFileSync(restoreFile, "utf8")) as { database: string; docs: { collection: string; _id: string; from: string }[] };
    if (backup.database !== dbName) throw new Error(`Backup is for "${backup.database}", connected to "${dbName}". Abort.`);
    for (const d of backup.docs) {
      await db.collection(d.collection).updateOne({ _id: new mongoose.Types.ObjectId(d._id) }, { $set: { category: d.from } });
    }
    console.log(`Restored ${backup.docs.length} change(s) from ${restoreFile}`);
    return;
  }

  const plan: TPlan[] = [];
  for (const collection of COLLECTIONS) {
    const docs = await db.collection(collection).find({ category: { $type: "string", $nin: ["", ...OPTIONS] } }).project({ category: 1 }).toArray();
    docs.forEach((doc) => plan.push({ collection, _id: doc._id, from: doc.category, to: OPTIONS[Math.floor(Math.random() * OPTIONS.length)] }));
  }

  console.log(plan.length === 0 ? "Nothing to change." : `${plan.length} change(s):`);
  plan.forEach((p) => console.log(`  ${p.collection} ${p._id} category: ${JSON.stringify(p.from)} -> ${JSON.stringify(p.to)}`));
  if (!has("--apply")) {
    console.log("Dry run only. Nothing was written.");
    return;
  }
  if (arg("--confirm-db") !== dbName) throw new Error(`--confirm-db must equal the connected database name ("${dbName}"). Abort, nothing written.`);
  if (plan.length === 0) return;

  const dir = path.join(process.cwd(), "logs");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `school-category-migration-${dbName}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify({ database: dbName, createdAt: new Date().toISOString(), docs: plan.map((p) => ({ collection: p.collection, _id: String(p._id), from: p.from })) }, null, 2));
  console.log(`Backup written: ${file}`);

  for (const p of plan) {
    await db.collection(p.collection).updateOne({ _id: p._id, category: p.from }, { $set: { category: p.to } });
  }
  console.log(`Updated ${plan.length} change(s). Undo with: node dist/scripts/migrateSchoolCategory.js --restore "${file}"`);
};

main()
  .catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
