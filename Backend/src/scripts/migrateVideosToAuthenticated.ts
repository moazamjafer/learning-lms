import mongoose from "mongoose";
import { connectDatabase } from "../config/db.js";
import { env } from "../config/env.js";
import { Course } from "../models/course.model.js";
import { MediaService } from "../services/media.service.js";

/**
 * Moves every uploaded course video from the public `upload` delivery type to
 * `authenticated`, then removes the stored public URL from the lesson.
 *
 * This is what closes ALREADY-LEAKED links: once an asset is authenticated, the
 * previously harvested res.cloudinary.com/.../video/upload/... URL stops working.
 *
 * Usage:
 *   npx tsx src/scripts/migrateVideosToAuthenticated.ts --dry-run
 *   npx tsx src/scripts/migrateVideosToAuthenticated.ts
 *
 * Idempotent: assets already authenticated simply fail the rename and are skipped;
 * lessons with no public URL are left alone.
 */

const dryRun = process.argv.includes("--dry-run");

async function migrate(): Promise<void> {
  if (!env.mongodbUri) {
    throw new Error("MONGODB_URI is missing in Backend/.env");
  }
  await connectDatabase(env.mongodbUri);

  const courses = await Course.find({ "modules.lessons.videoPublicId": { $exists: true } });
  console.log(`[migrate] ${courses.length} course(s) with videos${dryRun ? " (dry run)" : ""}`);

  let moved = 0;
  let alreadyProtected = 0;
  let failed = 0;
  const orphaned: string[] = [];

  for (const course of courses) {
    for (const mod of course.modules) {
      for (const lesson of mod.lessons) {
        // Legacy lesson: public URL but no public id — cannot be re-signed.
        if (!lesson.videoPublicId) {
          if (lesson.videoUrl) {
            orphaned.push(`${course.title} / ${lesson.title}`);
          }
          continue;
        }

        const label = `${course.title} / ${lesson.title}`;

        if (dryRun) {
          console.log(`[dry-run] would protect ${label} (${lesson.videoPublicId})`);
          moved += 1;
          continue;
        }

        try {
          await MediaService.makeVideoAuthenticated(lesson.videoPublicId);
          moved += 1;
          console.log(`[migrate] protected ${label}`);
        } catch (err) {
          const message = err instanceof Error ? err.message : String(err);
          // A 400/404 here almost always means it is already authenticated.
          if (/already|same|not found/i.test(message)) {
            alreadyProtected += 1;
            console.log(`[migrate] already protected ${label}`);
          } else {
            failed += 1;
            console.error(`[migrate] FAILED ${label}: ${message}`);
            continue;
          }
        }

        // Drop the permanent public URL; playback now goes through /api/playback.
        if (lesson.videoUrl) {
          lesson.videoUrl = undefined;
          await course.save();
        }
      }
    }
  }

  if (orphaned.length > 0) {
    console.warn(
      `\n[migrate] ${orphaned.length} lesson(s) have a public URL but no publicId and must be re-uploaded:`,
    );
    orphaned.forEach((entry) => console.warn(`  - ${entry}`));
  }

  console.log(
    `\n[migrate] done: moved=${moved} alreadyProtected=${alreadyProtected} failed=${failed}${dryRun ? " (dry run)" : ""}`,
  );
  await mongoose.disconnect();

  if (failed > 0) process.exitCode = 1;
}

migrate().catch((err) => {
  console.error("[migrate] fatal:", err);
  process.exit(1);
});
