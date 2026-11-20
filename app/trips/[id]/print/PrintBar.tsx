"use client";
import { useEffect } from "react";
import Link from "next/link";

/** Opens the print dialog (choose "Save as PDF") once the page has loaded. Hidden in the printout. */
export function PrintBar({ tripId }: { tripId: string }) {
  useEffect(() => {
    const t = setTimeout(() => window.print(), 600);
    return () => clearTimeout(t);
  }, []);
  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-[20px] bg-sun-tint p-4 print:hidden">
      <p className="text-sm">📄 In the print window, choose <b>Save as PDF</b> as the destination.</p>
      <div className="flex gap-2">
        <Link href={`/trips/${tripId}`} className="btn-ghost">← Back to trip</Link>
        <button onClick={() => window.print()} className="btn-cta">Save as PDF</button>
      </div>
    </div>
  );
}
