import type { NextConfig } from "next";
import { PHASE_DEVELOPMENT_SERVER } from "next/constants";

export default function config(phase: string): NextConfig {
  return {
    // `next dev` and `next build` must not share an output directory: a build
    // wipes `.next` while the dev compiler may be writing to it, which produces
    // intermittent "Invariant: no direct app page entry found" failures.
    distDir: phase === PHASE_DEVELOPMENT_SERVER ? ".next-dev" : ".next",

    // Disable build-time Google Fonts optimization to prevent build failures
    // when Vercel's build environment cannot reach the Google Fonts API.
    // Fonts still load from Google Fonts CDN at runtime via CSS.
    optimizeFonts: false,
  };
}
