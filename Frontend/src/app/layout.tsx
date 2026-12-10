import type { Metadata } from "next";
import type { ReactNode } from "react";
import { Bricolage_Grotesque, Fraunces } from "next/font/google";
import { Navbar } from "@/components/Navbar";
import { AuthProvider } from "@/context/auth-context";
import "./globals.css";

const display = Fraunces({
  subsets: ["latin"],
  variable: "--font-display",
  weight: ["400", "500", "600", "700"],
  display: "swap",
});

const ui = Bricolage_Grotesque({
  subsets: ["latin"],
  variable: "--font-ui",
  weight: ["300", "400", "500", "600", "700"],
  display: "swap",
});

export const metadata: Metadata = {
  title: "Lern — Learning Atelier",
  description: "A multi-instructor learning atelier with an AI tutor built in.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  // Evaluated at build time. A production build without NEXT_PUBLIC_API_URL
  // cannot reach any backend, so say so on screen instead of failing silently.
  const apiUrl = process.env.NEXT_PUBLIC_API_URL;
  const apiMisconfigured =
    process.env.NODE_ENV === "production" && (!apiUrl || apiUrl.includes("localhost"));

  return (
    <html lang="en" className={`${display.variable} ${ui.variable}`}>
      <body>
        <AuthProvider>
          <Navbar />
          {apiMisconfigured && (
            <div className="config-warning" role="alert">
              <strong>API not configured.</strong> This deployment was built without{" "}
              <code>NEXT_PUBLIC_API_URL</code>, so the app cannot reach the backend.
              Set it to your API URL (<code>https://your-api.vercel.app/api</code>) and
              redeploy.
            </div>
          )}
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
