import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { User } from "../models/user.model.js";

async function seedAdmin(): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is missing in Backend/.env");
  }

  const name = process.env.ADMIN_NAME ?? "Platform Admin";
  const email = (process.env.ADMIN_EMAIL ?? "admin@lms.local").toLowerCase();
  const password = process.env.ADMIN_PASSWORD ?? "Admin12345!";

  await connectDatabase(env.mongodbUri);

  const existing = await User.findOne({ email });
  if (existing) {
    if (!existing.roles.includes("admin")) {
      existing.roles.push("admin");
      await existing.save();
      console.log(`[seed] Granted admin role to existing user: ${email}`);
    } else {
      console.log(`[seed] Admin already exists: ${email}`);
    }
    await mongoose.disconnect();
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await User.create({
    name,
    email,
    passwordHash,
    roles: ["student", "admin"],
    teacherProfile: { status: "none" },
  });

  console.log(`[seed] Created admin account: ${email}`);
  await mongoose.disconnect();
}

seedAdmin().catch((err) => {
  console.error("[seed] Failed:", err);
  process.exit(1);
});
