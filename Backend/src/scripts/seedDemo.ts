import bcrypt from "bcryptjs";
import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { Course } from "../models/course.model.js";
import { User } from "../models/user.model.js";

const SAMPLE_VIDEO = "https://www.w3schools.com/html/mov_bbb.mp4";

const DEMO_TEACHERS = [
  { name: "Sarah Khan", email: "sarah@lms.local", bio: "Full-Stack Next.js & TypeScript Architect" },
  { name: "Ali Raza", email: "ali@lms.local", bio: "Backend & Distributed Systems Engineer" },
  { name: "Usman Tariq", email: "usman@lms.local", bio: "Fintech, Stripe & Cloud Infrastructure Lead" },
];

async function seedDemo(): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is missing in Backend/.env");
  }
  await connectDatabase(env.mongodbUri);

  const passwordHash = await bcrypt.hash("Teacher123!", 10);
  const teacherIds: mongoose.Types.ObjectId[] = [];

  for (const t of DEMO_TEACHERS) {
    let user = await User.findOne({ email: t.email });
    if (!user) {
      user = await User.create({
        name: t.name,
        email: t.email,
        passwordHash,
        roles: ["student", "teacher"],
        teacherProfile: {
          status: "approved",
          bio: t.bio,
          appliedAt: new Date(),
          approvedAt: new Date(),
        },
      });
    } else {
      let changed = false;
      if (!user.roles.includes("teacher")) {
        user.roles.push("teacher");
        changed = true;
      }
      if (user.teacherProfile.status !== "approved") {
        user.teacherProfile.status = "approved";
        changed = true;
      }
      if (!user.teacherProfile.bio) {
        user.teacherProfile.bio = t.bio;
        changed = true;
      }
      if (!user.teacherProfile.approvedAt) {
        user.teacherProfile.approvedAt = new Date();
        changed = true;
      }
      if (changed) await user.save();
    }
    teacherIds.push(user._id);
  }

  const demoCourses = [
    {
      teacherId: teacherIds[0],
      title: "Next.js 15 & TypeScript Mastery",
      description: "Build production App Router apps with clean architecture, auth flows, and modern UI.",
      status: "published" as const,
      pricing: { oneTimePriceCents: 4900, monthlyPriceCents: 1500, currency: "usd" as const },
      modules: [
        {
          title: "Module 1: App Router Foundations",
          order: 0,
          lessons: [
            { title: "Course Overview & Architecture", order: 0, isFreePreview: true, videoUrl: SAMPLE_VIDEO, durationSeconds: 180 },
            { title: "Server vs Client Components", order: 1, isFreePreview: false, videoUrl: SAMPLE_VIDEO, durationSeconds: 420 },
          ],
        },
      ],
    },
    {
      teacherId: teacherIds[1],
      title: "Express, MongoDB & System Design",
      description: "Master 3-layer APIs, RBAC security, MongoDB indexing, and clean ≤300-line modules.",
      status: "published" as const,
      pricing: { oneTimePriceCents: 5900, monthlyPriceCents: 1900, currency: "usd" as const },
      modules: [
        {
          title: "Module 1: Clean Backend Layers",
          order: 0,
          lessons: [
            { title: "Why 3-Layer Architecture Scales", order: 0, isFreePreview: true, videoUrl: SAMPLE_VIDEO, durationSeconds: 240 },
            { title: "Embedded vs Referenced Schemas", order: 1, isFreePreview: false, videoUrl: SAMPLE_VIDEO, durationSeconds: 510 },
          ],
        },
      ],
    },
    {
      teacherId: teacherIds[2],
      title: "Stripe Payments, Webhooks & Ledgers",
      description: "Implement idempotent webhooks, one-time & monthly billing, and append-only ledgers.",
      status: "published" as const,
      pricing: { oneTimePriceCents: 7900, monthlyPriceCents: 2500, currency: "usd" as const },
      modules: [
        {
          title: "Module 1: Payment Security",
          order: 0,
          lessons: [
            { title: "Why express.raw() Matters for Webhooks", order: 0, isFreePreview: true, videoUrl: SAMPLE_VIDEO, durationSeconds: 210 },
            { title: "Avoiding Double-Credit on Subscriptions", order: 1, isFreePreview: false, videoUrl: SAMPLE_VIDEO, durationSeconds: 480 },
          ],
        },
      ],
    },
    {
      teacherId: teacherIds[0],
      title: "Cloudinary Direct Media Pipelines",
      description: "Upload large course videos directly from browser to Cloudinary with signed tickets.",
      status: "published" as const,
      pricing: { oneTimePriceCents: 3900, monthlyPriceCents: null, currency: "usd" as const },
      modules: [
        {
          title: "Module 1: Signed Uploads",
          order: 0,
          lessons: [
            { title: "Generating Upload Signatures", order: 0, isFreePreview: true, videoUrl: SAMPLE_VIDEO, durationSeconds: 195 },
            { title: "XHR Progress Bars in React", order: 1, isFreePreview: false, videoUrl: SAMPLE_VIDEO, durationSeconds: 360 },
          ],
        },
      ],
    },
  ];

  let created = 0;
  for (const c of demoCourses) {
    const exists = await Course.exists({ title: c.title });
    if (!exists) {
      await Course.create(c);
      created++;
    }
  }

  console.log(`[seed] Demo teachers ready (${teacherIds.length}), created ${created} new courses.`);
  await mongoose.disconnect();
}

seedDemo().catch((err) => {
  console.error("[seed] Demo failed:", err);
  process.exit(1);
});
