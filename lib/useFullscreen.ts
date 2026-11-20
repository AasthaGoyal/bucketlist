"use client";
import { useCallback, useEffect, useRef, useState } from "react";

/** Toggle the browser's full-screen mode for one element (Esc exits). */
export function useFullscreen<T extends HTMLElement>() {
  const ref = useRef<T>(null);
  const [active, setActive] = useState(false);
  const [supported, setSupported] = useState(false);

  useEffect(() => {
    setSupported(typeof document !== "undefined" && !!document.fullscreenEnabled);
    const onChange = () => setActive(!!ref.current && document.fullscreenElement === ref.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, []);

  const toggle = useCallback(async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await ref.current?.requestFullscreen();
    } catch {
      /* not allowed (e.g. iframe) — ignore */
    }
  }, []);

  return { ref, active, supported, toggle };
}
