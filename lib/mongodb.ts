import { MongoClient, type Db } from "mongodb";

// Reuse one client across hot reloads (dev) and warm serverless invocations (Vercel).
const globalForMongo = globalThis as typeof globalThis & {
  _weddingMongo?: Promise<MongoClient>;
};

function mongoUri(): string {
  const { MONGODB_URI, MONGODB_USER, MONGODB_PASSWORD, MONGODB_HOST } = process.env;
  if (MONGODB_URI) return MONGODB_URI;
  if (!MONGODB_USER || !MONGODB_PASSWORD || !MONGODB_HOST) {
    throw new Error(
      "MongoDB is not configured. Set MONGODB_URI, or MONGODB_USER + MONGODB_PASSWORD + MONGODB_HOST.",
    );
  }
  return `mongodb+srv://${encodeURIComponent(MONGODB_USER)}:${encodeURIComponent(
    MONGODB_PASSWORD,
  )}@${MONGODB_HOST}/?retryWrites=true&w=majority&appName=wedding-travel`;
}

export async function getDb(): Promise<Db> {
  if (!globalForMongo._weddingMongo) {
    const client = new MongoClient(mongoUri(), { maxPoolSize: 5, serverSelectionTimeoutMS: 10_000 });
    globalForMongo._weddingMongo = client.connect().catch((err) => {
      globalForMongo._weddingMongo = undefined; // allow a retry on the next request
      throw err;
    });
  }
  const client = await globalForMongo._weddingMongo;
  return client.db(process.env.MONGODB_DB || "wedding_travel");
}
