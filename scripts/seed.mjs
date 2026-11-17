// Loads data/seed.json into MongoDB.
//   npm run seed            → only if the database is empty
//   npm run seed -- --force → wipe journeys/bookings/settings and reload
import { readFileSync } from "node:fs";
import { randomUUID } from "node:crypto";
import { MongoClient } from "mongodb";

const force = process.argv.includes("--force");
const env = process.env;
const uri =
  env.MONGODB_URI ||
  `mongodb+srv://${encodeURIComponent(env.MONGODB_USER ?? "")}:${encodeURIComponent(
    env.MONGODB_PASSWORD ?? "",
  )}@${env.MONGODB_HOST}/?retryWrites=true&w=majority&appName=wedding-travel`;
if (!env.MONGODB_URI && !env.MONGODB_HOST) {
  console.error("MongoDB env vars missing. Run with: npm run seed (reads .env.local)");
  process.exit(1);
}

const seed = JSON.parse(readFileSync(new URL("../data/seed.json", import.meta.url), "utf8"));
const client = new MongoClient(uri, { serverSelectionTimeoutMS: 15000 });

try {
  await client.connect();
  const db = client.db(env.MONGODB_DB || "wedding_travel");
  const journeysCol = db.collection("journeys");
  const bookingsCol = db.collection("bookings");
  const settingsCol = db.collection("settings");

  const existing = await bookingsCol.countDocuments();
  if (existing > 0 && !force) {
    console.log(`Database already has ${existing} tickets — nothing changed. Use "npm run seed -- --force" to wipe and reload.`);
    process.exit(0);
  }
  if (force) {
    await Promise.all([journeysCol.deleteMany({}), bookingsCol.deleteMany({}), settingsCol.deleteMany({})]);
  }

  const idByKey = new Map();
  const journeys = seed.journeys.map(({ key, ...j }) => {
    const _id = randomUUID();
    idByKey.set(key, _id);
    return { _id, ...j };
  });

  const now = new Date().toISOString();
  const bookings = seed.bookings.map(({ journey, passengers, ...b }) => {
    const journeyId = idByKey.get(journey);
    if (!journeyId) throw new Error(`Unknown journey key "${journey}" for PNR ${b.pnr}`);
    return {
      _id: randomUUID(),
      journeyId,
      notes: "",
      ...b,
      passengers: passengers.map(([name, age, sex, status, coach, seat, berth, waitNo]) => ({
        id: randomUUID(),
        name,
        age,
        sex,
        status,
        coach,
        seat,
        berth,
        waitNo,
      })),
      updatedAt: now,
    };
  });

  await journeysCol.insertMany(journeys);
  await bookingsCol.insertMany(bookings);
  await settingsCol.updateOne({ _id: "site" }, { $set: seed.settings }, { upsert: true });

  const passengers = bookings.reduce((n, b) => n + b.passengers.length, 0);
  console.log(`Seeded ${journeys.length} trains, ${bookings.length} tickets, ${passengers} passengers into "${db.databaseName}".`);
} finally {
  await client.close();
}
