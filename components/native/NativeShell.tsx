"use client";
import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { isNativeApp, nativePlatform } from "@/lib/native";

/**
 * Only does anything inside the Bucketlist phone app:
 * - Android back button goes back a page (instead of closing the app)
 * - links to mybucketlist.travel tapped elsewhere (emails, messages) open inside the app
 * - status bar sits over the sky-blue strip, and the splash hides once the page is ready
 */
export function NativeShell() {
  const router = useRouter();

  useEffect(() => {
    if (!isNativeApp()) return;
    document.documentElement.dataset.app = nativePlatform();
    const cleanups: (() => void)[] = [];
    let cancelled = false;

    (async () => {
      const [{ App }, { StatusBar, Style }, { SplashScreen }] = await Promise.all([
        import("@capacitor/app"),
        import("@capacitor/status-bar"),
        import("@capacitor/splash-screen"),
      ]);
      if (cancelled) return;

      StatusBar.setStyle({ style: Style.Light }).catch(() => {});
      SplashScreen.hide().catch(() => {});

      const back = await App.addListener("backButton", ({ canGoBack }) => {
        if (canGoBack) window.history.back();
        else App.minimizeApp();
      });
      const open = await App.addListener("appUrlOpen", ({ url }) => {
        try {
          const u = new URL(url);
          if (/(^|\.)mybucketlist\.travel$/.test(u.hostname)) router.push(u.pathname + u.search + u.hash);
        } catch {
          /* not a link we handle */
        }
      });
      cleanups.push(() => back.remove(), () => open.remove());
    })();

    return () => {
      cancelled = true;
      cleanups.forEach((f) => f());
    };
  }, [router]);

  return null;
}
