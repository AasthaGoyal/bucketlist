import type { Metadata } from "next";
import { Caveat, Fraunces, Geist } from "next/font/google";
import "./globals.css";
import { Nav } from "@/components/Nav";
import { Footer } from "@/components/Footer";
import { FeedbackButton } from "@/components/FeedbackButton";
import { ClickBeacon } from "@/components/analytics/ClickBeacon";
import { Clarity } from "@/components/analytics/Clarity";
import { clarityId } from "@/lib/clarity";
import { NativeShell } from "@/components/native/NativeShell";
import { VercelAnalytics } from "@/components/analytics/VercelAnalytics";
import { GoogleAnalytics } from "@/components/analytics/GoogleAnalytics";
import { gaBootstrap, gaMeasurementId } from "@/lib/analytics";
import { getUser } from "@/lib/supabase/server";
import { preconnect } from "react-dom";
import { getPosts } from "@/lib/blog";

// Fraunces: warm editorial serif for headings · Geist: everything you read or press
const display = Fraunces({ variable: "--font-display", subsets: ["latin"], axes: ["opsz"] });
const body = Geist({ variable: "--font-body", subsets: ["latin"] });
// Caveat: handwritten captions on postcards only
const hand = Caveat({ variable: "--font-hand", subsets: ["latin"], weight: ["600", "700"], preload: false }); // not preloaded: only on postcards, below the fold

// viewportFit "cover" lets the phone app draw edge to edge; safe-area padding in globals.css keeps content clear of the notch
export const viewport = { colorScheme: "light", themeColor: "#74c3fb", viewportFit: "cover" as const };

export const metadata: Metadata = {
  metadataBase: new URL("https://www.mybucketlist.travel"),
  title: { default: "Bucketlist", template: "%s · Bucketlist" },
  description: "Pin your bucket list, see when to go, and get itineraries where every place is checked: open, loved and reviewed this year.",
  applicationName: "Bucketlist",
  openGraph: { siteName: "Bucketlist", type: "website", locale: "en_NZ" },
  twitter: { card: "summary_large_image" },
};

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  // hero photos come from Unsplash: open the connection while the HTML is still arriving
  preconnect("https://images.unsplash.com");
  const gaId = gaMeasurementId();
  const blogLive = getPosts().length > 0;
  const { supabase, user } = await getUser();
  let profile: { name: string | null } | null = null;
  if (user) {
    ({ data: profile } = await supabase.from("profiles").select("name").eq("user_id", user.id).maybeSingle());
    if (!profile) {
      // Self-heal: a signed-in user must always have a profile row (e.g. if rows were deleted by hand).
      const meta = user.user_metadata ?? {};
      const name = (meta.name as string | undefined) || user.email?.split("@")[0] || null;
      await supabase
        .from("profiles")
        .upsert({ user_id: user.id, name, home_country: (meta.home_country as string | undefined) ?? null }, { onConflict: "user_id", ignoreDuplicates: true });
      profile = { name };
    }
  }
  return (
    // suppressHydrationWarning: browser extensions often add attributes/styles to <html>/<body>
    // (e.g. style="isolation:isolate"), which React would otherwise flag as a mismatch.
    <html lang="en" suppressHydrationWarning>
      <body className={`${display.variable} ${body.variable} ${hand.variable} antialiased min-h-dvh`} suppressHydrationWarning>
        {user && <Nav name={profile?.name ?? null} email={user.email ?? null} blog={blogLive} />}
        <main className="mx-auto w-full max-w-6xl px-4 pb-10 pt-6 sm:px-6">{children}</main>
        <Footer signedIn={!!user} blog={blogLive} />
        <FeedbackButton signedIn={!!user} />
        <ClickBeacon />
        <Clarity id={clarityId()} />
        <VercelAnalytics />
        {gaId && (
          <>
            <script dangerouslySetInnerHTML={{ __html: gaBootstrap(gaId) }} />
            <GoogleAnalytics id={gaId} />
          </>
        )}
        <NativeShell />
      </body>
    </html>
  );
}
