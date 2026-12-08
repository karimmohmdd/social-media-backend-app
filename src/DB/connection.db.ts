import mongoose from "mongoose";
import { setServers } from "node:dns/promises";
import { DB_URI, MONGO_DNS_SERVERS } from "../config/config.ts";
import { client, connectRedis } from "./redis.connection.ts";

export function databaseServicesReady() {
  return mongoose.connection.readyState === 1 && client.isReady;
}

const dbConnection = async () => {
  try {
    if (MONGO_DNS_SERVERS?.length) setServers(MONGO_DNS_SERVERS);
    await mongoose.connect(DB_URI, { serverSelectionTimeoutMS: 10_000 });
    await connectRedis();
    console.log(`MongoDB Connected`);
  } catch (error) {
    console.error(
      "Database connection error:",
      error instanceof Error ? error.name : "Unknown error",
    );
  }
};

export default dbConnection;
