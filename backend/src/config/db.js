import mongoose from "mongoose";

export async function connectDb() {
  const uri = process.env.MONGO_URI || "mongodb://localhost:27017/portfolio";
  mongoose.set("strictQuery", true);
  // Only override the database name when DB_NAME is explicitly provided;
  // otherwise honour the database in the connection string.
  const options = process.env.DB_NAME ? { dbName: process.env.DB_NAME } : {};
  await mongoose.connect(uri, options);
}
