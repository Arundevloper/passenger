import { MongoClient, type Db } from "mongodb";

// Reuse one client across hot reloads (dev) and warm serverless invocations (Vercel).
const globalForMongo = globalThis as typeof globalThis & {
  _weddingMongo?: Promise<MongoClient>;
};

function mongoUri(): string {
  return "mongodb+srv://arunsharma96025:arundev123.@pdfeditor.lu4uirh.mongodb.net/?retryWrites=true&w=majority&appName=wedding-travel";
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
  return client.db("wedding_travel");
}
