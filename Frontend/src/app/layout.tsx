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
  return (
    <html lang="en" className={`${display.variable} ${ui.variable}`}>
      <body>
        <AuthProvider>
          <Navbar />
          {children}
        </AuthProvider>
      </body>
    </html>
  );
}
