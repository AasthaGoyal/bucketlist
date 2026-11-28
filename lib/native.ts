"use client";
/**
 * Helpers for when the website runs inside the Bucketlist phone app (Capacitor shell).
 * In a normal browser every helper here is a no-op or returns false, so the site behaves as before.
 */
import { Capacitor } from "@capacitor/core";

/** True only inside the iPhone/Android app. */
export function isNativeApp(): boolean {
  return typeof window !== "undefined" && Capacitor.isNativePlatform();
}

export function nativePlatform(): "ios" | "android" | "web" {
  return typeof window === "undefined" ? "web" : (Capacitor.getPlatform() as "ios" | "android" | "web");
}

function blobToBase64(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const r = new FileReader();
    r.onload = () => resolve(String(r.result).split(",")[1] ?? "");
    r.onerror = () => reject(r.error);
    r.readAsDataURL(blob);
  });
}

/** Opens the phone's own share sheet with an image file. Throws AbortError-like errors when cancelled. */
export async function nativeShareFile(file: File, text: string): Promise<void> {
  const [{ Filesystem, Directory }, { Share }] = await Promise.all([import("@capacitor/filesystem"), import("@capacitor/share")]);
  const saved = await Filesystem.writeFile({ path: file.name, data: await blobToBase64(file), directory: Directory.Cache });
  await Share.share({ text, files: [saved.uri], dialogTitle: "Share your passport" });
}

/** Saves a file to the phone (Documents on iOS, which shows in the Files app). Returns where it went. */
export async function nativeSaveFile(file: File): Promise<string> {
  const { Filesystem, Directory } = await import("@capacitor/filesystem");
  const res = await Filesystem.writeFile({ path: file.name, data: await blobToBase64(file), directory: Directory.Documents });
  return res.uri;
}

/** A light tap feel on the phone; silent everywhere else. */
export async function tapFeedback(): Promise<void> {
  if (!isNativeApp()) return;
  try {
    const { Haptics, ImpactStyle } = await import("@capacitor/haptics");
    await Haptics.impact({ style: ImpactStyle.Light });
  } catch {
    /* haptics are a nicety */
  }
}

/** True when the user cancelled a native share sheet (not a real failure). */
export function isShareCancel(e: unknown): boolean {
  const msg = String((e as Error)?.message ?? e);
  return (e as Error)?.name === "AbortError" || /cancel/i.test(msg);
}
