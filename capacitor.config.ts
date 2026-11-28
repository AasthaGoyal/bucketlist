import type { CapacitorConfig } from "@capacitor/cli";

/**
 * The Bucketlist phone app: a native shell that opens the live website.
 * Website changes reach the app straight away; only shell changes need a new store build.
 */
const config: CapacitorConfig = {
  appId: "travel.mybucketlist.app",
  appName: "Bucketlist",
  webDir: "mobile/www",
  server: {
    url: "https://www.mybucketlist.travel/home",
    // shown when the phone is offline or the site can't load
    errorPath: "offline.html",
    allowNavigation: ["www.mybucketlist.travel", "mybucketlist.travel", "*.supabase.co"],
  },
  ios: { contentInset: "never", backgroundColor: "#74c3fb" },
  android: { backgroundColor: "#74c3fb" },
  plugins: {
    SplashScreen: {
      launchShowDuration: 1200,
      backgroundColor: "#74c3fb",
      showSpinner: false,
      androidScaleType: "CENTER_INSIDE",
    },
    StatusBar: { style: "LIGHT", backgroundColor: "#74c3fb", overlaysWebView: true },
  },
};

export default config;
