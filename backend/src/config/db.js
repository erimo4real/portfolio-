import mongoose from "mongoose";

export async function connectDb() {
  const uri = process.env.MONGO_URI || "mongodb://localhost:27017/portfolio";
  mongoose.set("strictQuery", true);
  // Always default the database name to "portfolio" when DB_NAME is not set.
  // Production's MONGO_URI has no database path, so omitting dbName silently
  // connects to MongoDB's default "test" database and the site appears empty.
  await mongoose.connect(uri, { dbName: process.env.DB_NAME || "portfolio" });
}
