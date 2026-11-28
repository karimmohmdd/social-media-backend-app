import { createClient } from "redis";
import { REDIS_URI } from "../config/config.ts";

export const client = createClient({
  url: REDIS_URI,
  disableOfflineQueue: true,
  socket: {
    connectTimeout: 5_000,
    reconnectStrategy: (retries) =>
      retries >= 3 ? false : 250 * (retries + 1),
  },
});

client.on("error", (error) => console.error("Redis error:", error.name));

export async function connectRedis() {
  try {
    await client.connect();
    console.log("Redis connected");
  } catch (error) {
    console.log("Redis connection error");
    throw error;
  }
}
