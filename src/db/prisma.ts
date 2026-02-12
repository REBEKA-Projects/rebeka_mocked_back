import { PrismaClient } from "@prisma/client";
import { PrismaNeon } from "@prisma/adapter-neon";
import { neonConfig } from "@neondatabase/serverless";
import ws from "ws";

// Configure Neon serverless driver to use WebSocket in Node.js environments
neonConfig.webSocketConstructor = ws;

const connectionString = process.env.DATABASE_URL;

if (!connectionString) {
  throw new Error("DATABASE_URL environment variable is not set");
}

// Create Neon adapter for Prisma
const adapter = new PrismaNeon({ connectionString });

// Singleton Prisma client using the Neon adapter
export const prisma = new PrismaClient({ adapter });

