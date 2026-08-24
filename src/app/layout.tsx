import type { Metadata } from "next";

import { CartDrawer } from "@/components/cart-drawer";
import { CookieBanner } from "@/components/cookie-banner";
import { Footer } from "@/components/footer";
import { Header } from "@/components/header";
import { siteConfig } from "@/lib/site";

import "./globals.css";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  title: { default: `${siteConfig.name} | Classroom organization for teachers`, template: `%s | ${siteConfig.shortName}` },
  description: "Calm classroom organization, planners, labels, dry erase tools, and display systems designed for adult educators.",
};

export default function RootLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return <html lang="en"><body><Header /><main id="main-content">{children}</main><Footer /><CartDrawer /><CookieBanner /></body></html>;
}
