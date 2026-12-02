import mongoose from "mongoose";

let connectionPromise: Promise<typeof mongoose> | null = null;

export async function connectDatabase(uri: string): Promise<void> {
  if (!uri) {
    console.warn("[db] MONGODB_URI is empty — skipping database connection.");
    return;
  }

  if (mongoose.connection.readyState === 1) {
    return;
  }

  if (!connectionPromise) {
    connectionPromise = mongoose.connect(uri).catch((err) => {
      connectionPromise = null;
      throw err;
    });
  }

  await connectionPromise;
  console.log("[db] Connected to MongoDB");
}
