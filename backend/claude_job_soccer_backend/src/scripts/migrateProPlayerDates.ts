/**
 * One-time clean-up for the Professional player "Team joined" and "Contract expires" (client round 4, 2026-11-30).
 * Both used to be free text; they are now dates (saved as YYYY-MM-DD, picked with the date picker).
 *
 *   node dist/scripts/migrateProPlayerDates.js                       dry run: only lists what would change
 *   node dist/scripts/migrateProPlayerDates.js --apply --confirm-db <database name>
 *   node dist/scripts/migrateProPlayerDates.js --restore <backup file>   undo a previous --apply
 *
 * Meant for the TEST data on staging (jobsoccer_dev): a value that is not already YYYY-MM-DD gets a random valid date
 * (Team joined: 1 to 10 years in the past; Contract expires: 6 months to 5 years ahead). Nothing else is touched.
 * --apply first writes the old values to ./logs/pro-dates-migration-*.json. Safe to run twice.
 */
import fs from "fs";
import path from "path";
import mongoose from "mongoose";
import config from "../config";

const COLLECTION = "professionalplayercans";
const ISO = /^\d{4}-\d{2}-\d{2}$/;
const DAY = 24 * 60 * 60 * 1000;

type TField = "teamsJoined" | "contractExpires";
type TPlan = { _id: mongoose.Types.ObjectId; field: TField; from: string; to: string };

const iso = (date: Date) => `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
const randomBetween = (fromDays: number, toDays: number) => iso(new Date(Date.now() + (fromDays + Math.random() * (toDays - fromDays)) * DAY));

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
    const backup = JSON.parse(fs.readFileSync(restoreFile, "utf8")) as { database: string; docs: { _id: string; field: TField; from: string }[] };
    if (backup.database !== dbName) throw new Error(`Backup is for "${backup.database}", connected to "${dbName}". Abort.`);
    for (const d of backup.docs) {
      await db.collection(COLLECTION).updateOne({ _id: new mongoose.Types.ObjectId(d._id) }, { $set: { [d.field]: d.from } });
    }
    console.log(`Restored ${backup.docs.length} change(s) from ${restoreFile}`);
    return;
  }

  const plan: TPlan[] = [];
  const docs = await db.collection(COLLECTION).find({}).project({ teamsJoined: 1, contractExpires: 1 }).toArray();
  for (const doc of docs) {
    if (typeof doc.teamsJoined === "string" && !ISO.test(doc.teamsJoined)) {
      plan.push({ _id: doc._id, field: "teamsJoined", from: doc.teamsJoined, to: randomBetween(-10 * 365, -30) });
    }
    if (typeof doc.contractExpires === "string" && !ISO.test(doc.contractExpires)) {
      plan.push({ _id: doc._id, field: "contractExpires", from: doc.contractExpires, to: randomBetween(180, 5 * 365) });
    }
  }

  console.log(plan.length === 0 ? "Nothing to change." : `${plan.length} change(s):`);
  plan.forEach((p) => console.log(`  ${p._id} ${p.field}: ${JSON.stringify(p.from)} -> ${JSON.stringify(p.to)}`));
  if (!has("--apply")) {
    console.log("Dry run only. Nothing was written.");
    return;
  }
  if (arg("--confirm-db") !== dbName) throw new Error(`--confirm-db must equal the connected database name ("${dbName}"). Abort, nothing written.`);
  if (plan.length === 0) return;

  const dir = path.join(process.cwd(), "logs");
  fs.mkdirSync(dir, { recursive: true });
  const file = path.join(dir, `pro-dates-migration-${dbName}-${new Date().toISOString().replace(/[:.]/g, "-")}.json`);
  fs.writeFileSync(file, JSON.stringify({ database: dbName, createdAt: new Date().toISOString(), docs: plan.map((p) => ({ _id: String(p._id), field: p.field, from: p.from })) }, null, 2));
  console.log(`Backup written: ${file}`);

  for (const p of plan) {
    await db.collection(COLLECTION).updateOne({ _id: p._id, [p.field]: p.from }, { $set: { [p.field]: p.to } });
  }
  console.log(`Updated ${plan.length} change(s). Undo with: node dist/scripts/migrateProPlayerDates.js --restore "${file}"`);
};

main()
  .catch((error) => {
    console.error("Migration failed:", error.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
