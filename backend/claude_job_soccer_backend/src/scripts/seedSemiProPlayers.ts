/**
 * Six DEMO Semi-Professional players (developer request 2026-12-22), the same people on staging and live.
 *
 *   node dist/scripts/seedSemiProPlayers.js                                   dry run: lists what would be created
 *   node dist/scripts/seedSemiProPlayers.js --apply --confirm-db <database>    creates the missing ones
 *   node dist/scripts/seedSemiProPlayers.js --remove --confirm-db <database>   deletes these demo players again
 *
 * - Every demo account has an e-mail ending in @jobsoccer.test; --remove touches nothing else.
 * - Photos: copy uploads/images/demo-semipro-<slug>.jpg into the server's ./uploads/images before --apply
 *   (a missing photo is left empty). With S3 storage the photo is also copied to the bucket.
 * - Highlights: the two highlight videos most used by the existing player profiles of THIS database are linked
 *   (no new video files); a player gets none when the database has none.
 * - Safe to run twice: players that already exist (same e-mail) are skipped.
 * - Each new player's Profile Quality is calculated at the end.
 */
import fs from "fs";
import path from "path";
import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import config from "../config";
import { Auth } from "../modules/auth/auth.model";
import { User } from "../modules/user/user.model";
import { SemiProfessionalPlayerProfile } from "../modules/candidate/semiProfessionalPlayerProfile/semiProfessionalPlayerProfile.model";
import { ProfessionalPlayerProfile } from "../modules/candidate/professionalPlayerProfile/professionalPlayerProfile.model";
import { AmateurPlayerProfile } from "../modules/candidate/amateurPlayerProfile/amateurPlayerProfile.model";
import { CandidateExperience } from "../modules/candidateExperience/candidateExperience.model";
import { CandidateEducation } from "../modules/candidateEducation/candidateEducation.model";
import { ProfileQualityService } from "../modules/profileQuality/profileQuality.service";
import { persistUploadedFiles } from "../shared/storage";

const ROLE = "Semi-Professional Player";
const DEMO_DOMAIN = "@jobsoccer.test";
const PASSWORD = "Test@123456";

type TDemoPlayer = {
  slug: string;
  firstName: string;
  lastName: string;
  profile: Record<string, unknown>;
  experience: { title: string; club: string; location: string; employmentType: string; startMonth: string; startYear: number; endMonth?: string; endYear?: number; current?: boolean }[];
  education: { instituteName: string; degree: string; fieldOfStudy: string; startMonth: string; startYear: number; endMonth: string; endYear: number; grade?: string };
};

const PLAYERS: TDemoPlayer[] = [
  {
    slug: "mateo-ricci", firstName: "Mateo", lastName: "Ricci",
    profile: {
      dateOfBirth: new Date("2001-03-14"), placeOfBirth: "Florence, Italy", nationality: "Italian", gender: "Male",
      languages: "Italian, English", height: { size: 178, unit: "cm" }, weight: { size: 73, unit: "kg" },
      currentClub: "AC Prato", division: "4", position: "Central midfielder", country: "Italy",
      availability: "Open to offers from summer 2027", foot: "Right", nationalTeamCategory: ["U19"], nationalTeamGames: "3",
      teamsJoined: "2023-07-01", contractExpires: "2027-06-30", phoneNumber: "+39 333 482 1957",
    },
    experience: [
      { title: "Central midfielder", club: "AC Prato", location: "Prato, Italy", employmentType: "Contract", startMonth: "July", startYear: 2023, current: true },
      { title: "Central midfielder", club: "Sangiovannese 1927", location: "San Giovanni Valdarno, Italy", employmentType: "Contract", startMonth: "August", startYear: 2020, endMonth: "June", endYear: 2023 },
    ],
    education: { instituteName: "Liceo Scientifico Sportivo Leonardo da Vinci", degree: "High School Diploma", fieldOfStudy: "Sports Science", startMonth: "September", startYear: 2015, endMonth: "June", endYear: 2020 },
  },
  {
    slug: "lucas-benitez", firstName: "Lucas", lastName: "Benítez",
    profile: {
      dateOfBirth: new Date("1999-08-02"), placeOfBirth: "Rosario, Argentina", nationality: "Argentine", gender: "Male",
      languages: "Spanish, English", height: { size: 183, unit: "cm" }, weight: { size: 78, unit: "kg" },
      currentClub: "Ourense CF", division: "3", position: "Striker", country: "Spain",
      availability: "Under contract, open to offers", foot: "Left", nationalTeamGames: "0",
      teamsJoined: "2024-07-15", contractExpires: "2026-06-30", phoneNumber: "+34 612 448 307",
    },
    experience: [
      { title: "Striker", club: "Ourense CF", location: "Ourense, Spain", employmentType: "Contract", startMonth: "July", startYear: 2024, current: true },
      { title: "Striker", club: "CA Central Córdoba (Rosario)", location: "Rosario, Argentina", employmentType: "Contract", startMonth: "January", startYear: 2020, endMonth: "June", endYear: 2024 },
    ],
    education: { instituteName: "Escuela de Educación Secundaria N.º 431", degree: "Secondary School Diploma", fieldOfStudy: "Natural Sciences", startMonth: "March", startYear: 2012, endMonth: "December", endYear: 2017 },
  },
  {
    slug: "kwame-asante", firstName: "Kwame", lastName: "Asante",
    profile: {
      dateOfBirth: new Date("2000-11-21"), placeOfBirth: "Kumasi, Ghana", nationality: "Ghanaian", gender: "Male",
      languages: "English, Twi", height: { size: 175, unit: "cm" }, weight: { size: 70, unit: "kg" },
      currentClub: "Dartford FC", division: "5", position: "Right winger", country: "United Kingdom",
      availability: "Available from January 2027", foot: "Right", nationalTeamGames: "0",
      teamsJoined: "2025-08-01", contractExpires: "2027-05-31", phoneNumber: "+44 7700 900 418",
    },
    experience: [
      { title: "Right winger", club: "Dartford FC", location: "Dartford, United Kingdom", employmentType: "PartTime", startMonth: "August", startYear: 2025, current: true },
      { title: "Right winger", club: "Welling United", location: "Welling, United Kingdom", employmentType: "PartTime", startMonth: "July", startYear: 2022, endMonth: "May", endYear: 2025 },
    ],
    education: { instituteName: "South Thames College", degree: "BTEC Level 3 Diploma", fieldOfStudy: "Sport and Exercise Science", startMonth: "September", startYear: 2017, endMonth: "June", endYear: 2019 },
  },
  {
    slug: "jonas-kruger", firstName: "Jonas", lastName: "Krüger",
    profile: {
      dateOfBirth: new Date("1998-05-09"), placeOfBirth: "Bremen, Germany", nationality: "German", gender: "Male",
      languages: "German, English", height: { size: 191, unit: "cm" }, weight: { size: 86, unit: "kg" },
      currentClub: "SV Meppen", division: "4", position: "GK", country: "Germany",
      availability: "Under contract until June 2027", foot: "Right", nationalTeamCategory: ["U17"], nationalTeamGames: "2",
      teamsJoined: "2022-07-01", contractExpires: "2027-06-30", phoneNumber: "+49 151 2384 6610",
    },
    experience: [
      { title: "Goalkeeper", club: "SV Meppen", location: "Meppen, Germany", employmentType: "Contract", startMonth: "July", startYear: 2022, current: true },
      { title: "Goalkeeper", club: "BSV Rehden", location: "Rehden, Germany", employmentType: "Contract", startMonth: "July", startYear: 2019, endMonth: "June", endYear: 2022 },
    ],
    education: { instituteName: "Gymnasium Horn, Bremen", degree: "Abitur", fieldOfStudy: "Sport and Biology", startMonth: "August", startYear: 2008, endMonth: "June", endYear: 2017 },
  },
  {
    slug: "diego-morales", firstName: "Diego", lastName: "Morales",
    profile: {
      dateOfBirth: new Date("2002-01-30"), placeOfBirth: "San Antonio, United States", nationality: "American", gender: "Male",
      languages: "English, Spanish", height: { size: 5.9, unit: "ft" }, weight: { size: 160, unit: "lb" },
      currentClub: "Union Omaha", division: "3", position: "Left back", country: "United States",
      availability: "Free agent after the 2026 season", foot: "Left", nationalTeamGames: "0",
      teamsJoined: "2025-02-10", contractExpires: "2026-11-30", phoneNumber: "+1 210 555 0147",
    },
    experience: [
      { title: "Left back", club: "Union Omaha", location: "Omaha, United States", employmentType: "Contract", startMonth: "February", startYear: 2025, current: true },
      { title: "Left back", club: "San Antonio FC Academy", location: "San Antonio, United States", employmentType: "PartTime", startMonth: "August", startYear: 2018, endMonth: "December", endYear: 2024 },
    ],
    education: { instituteName: "University of the Incarnate Word", degree: "Bachelor of Science", fieldOfStudy: "Kinesiology", startMonth: "August", startYear: 2020, endMonth: "May", endYear: 2024, grade: "3.4 GPA" },
  },
  {
    slug: "hugo-lefevre", firstName: "Hugo", lastName: "Lefèvre",
    profile: {
      dateOfBirth: new Date("1997-07-18"), placeOfBirth: "Lyon, France", nationality: "French", gender: "Male",
      languages: "French, English, Spanish", height: { size: 181, unit: "cm" }, weight: { size: 76, unit: "kg" },
      currentClub: "US Créteil-Lusitanos", division: "4", position: "Defensive midfielder", country: "France",
      availability: "Open to offers abroad", foot: "Both", nationalTeamGames: "0",
      teamsJoined: "2023-01-05", contractExpires: "2026-06-30", phoneNumber: "+33 6 48 27 91 35",
    },
    experience: [
      { title: "Defensive midfielder", club: "US Créteil-Lusitanos", location: "Créteil, France", employmentType: "Contract", startMonth: "January", startYear: 2023, current: true },
      { title: "Defensive midfielder", club: "Lyon-La Duchère", location: "Lyon, France", employmentType: "Contract", startMonth: "July", startYear: 2018, endMonth: "December", endYear: 2022 },
    ],
    education: { instituteName: "Lycée Ampère, Lyon", degree: "Baccalauréat", fieldOfStudy: "Sciences and Physical Education", startMonth: "September", startYear: 2012, endMonth: "July", endYear: 2015 },
  },
];

const args = process.argv.slice(2);
const apply = args.includes("--apply");
const remove = args.includes("--remove");
const confirmDb = args[args.indexOf("--confirm-db") + 1];
const emailOf = (p: TDemoPlayer) => `${p.slug}${DEMO_DOMAIN}`;
const photoKey = (p: TDemoPlayer) => `images/demo-semipro-${p.slug}.jpg`;

/** The two highlight videos used most by existing player profiles of this database. */
const pickHighlights = async () => {
  const counts = new Map<string, { n: number; durationSeconds: number; width?: number; height?: number; sizeBytes?: number }>();
  for (const Model of [ProfessionalPlayerProfile, AmateurPlayerProfile] as any[]) {
    const docs = await Model.find({ "videos.kind": "Highlights" }).select("videos").lean();
    for (const d of docs) for (const v of d.videos ?? []) {
      if (v.kind !== "Highlights" || !v.url || /^https?:/.test(v.url)) continue;
      const c = counts.get(v.url) ?? { n: 0, durationSeconds: v.durationSeconds ?? 0, width: v.width, height: v.height, sizeBytes: v.sizeBytes };
      c.n++;
      counts.set(v.url, c);
    }
  }
  return [...counts.entries()].sort((a, b) => b[1].n - a[1].n).slice(0, 2).map(([url, c]) => ({ url, ...c }));
};

(async () => {
  await mongoose.connect(config.database_url as string);
  const db = mongoose.connection.name;
  console.log("database:", db, remove ? "(REMOVE)" : apply ? "(APPLY)" : "(dry run)");
  if ((apply || remove) && confirmDb !== db) throw new Error(`--confirm-db must be "${db}"`);

  if (remove) {
    for (const p of PLAYERS) {
      const user: any = await User.findOne({ email: emailOf(p), role: ROLE });
      if (!user) { console.log(" not found", emailOf(p)); continue; }
      const userId = String(user._id);
      await CandidateExperience.deleteMany({ userId });
      await CandidateEducation.deleteMany({ userId });
      await SemiProfessionalPlayerProfile.deleteOne({ _id: user.profileId });
      await Auth.deleteOne({ _id: user.authId });
      await User.deleteOne({ _id: user._id });
      console.log(" removed", emailOf(p));
    }
    await mongoose.disconnect();
    process.exit(0);
  }

  const highlights = await pickHighlights();
  console.log("highlight videos to link:", highlights.map((h) => h.url).join(", ") || "none");
  const hash = await bcrypt.hash(PASSWORD, Number(config.bcrypt_salt_rounds) || 10);
  const created: string[] = [];

  for (const p of PLAYERS) {
    const email = emailOf(p);
    if (await User.exists({ email }) || await Auth.exists({ email })) { console.log(" exists, skipped", email); continue; }
    const photoPath = path.join("uploads", photoKey(p));
    const hasPhoto = fs.existsSync(photoPath);
    console.log(` ${apply ? "create" : "would create"} ${p.firstName} ${p.lastName} <${email}> ${p.profile.position}, ${p.profile.currentClub}; photo ${hasPhoto ? "yes" : "MISSING"}; experience ${p.experience.length}; education 1; highlights ${highlights.length}`);
    if (!apply) continue;

    const now = new Date();
    const lockedUntil = new Date(now); lockedUntil.setMonth(lockedUntil.getMonth() + 3);
    const profile = await SemiProfessionalPlayerProfile.create({
      ...p.profile,
      videos: highlights.map((h, i) => ({
        kind: "Highlights", url: h.url, durationSeconds: h.durationSeconds, width: h.width, height: h.height, sizeBytes: h.sizeBytes,
        title: `Match highlights ${i + 1}`, uploadedAt: now, lockedUntil,
      })),
    });
    const auth = await Auth.create({ email, password: hash, loginProvider: "email" });
    if (hasPhoto) await persistUploadedFiles([photoPath]);
    const user = await User.create({
      firstName: p.firstName, lastName: p.lastName, email, role: ROLE, userType: "candidate",
      profileId: profile._id, authId: auth._id, isVerified: true, language: "en",
      profileImage: hasPhoto ? `/${photoKey(p)}` : null,
    } as any);
    const userId = String(user._id);
    const profileId = String(profile._id);
    for (const e of p.experience) {
      await CandidateExperience.create({
        userId, profileId, candidateRole: ROLE, title: e.title, employmentType: e.employmentType, club: e.club, location: e.location,
        isCurrentlyWorking: !!e.current, startMonth: e.startMonth, startYear: e.startYear, endMonth: e.endMonth, endYear: e.endYear,
      } as any);
    }
    await CandidateEducation.create({ userId, profileId, candidateRole: ROLE, ...p.education } as any);
    created.push(userId);
  }

  for (const userId of created) {
    const q = await ProfileQualityService.recalculate(userId);
    console.log(" profile quality", userId, q ? `${q.score} ${q.level}` : "not calculated");
  }
  console.log(apply ? `${created.length} player(s) created` : "Dry run only. Nothing was written.");
  await mongoose.disconnect();
  process.exit(0);
})().catch(async (e) => { console.error(e.message); await mongoose.disconnect().catch(() => undefined); process.exit(1); });
