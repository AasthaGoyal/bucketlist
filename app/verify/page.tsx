import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyForm } from "./VerifyForm";

// utility page: keep out of Google but let it follow links
export const metadata: Metadata = { title: "Verify your email", robots: { index: false, follow: true } };

export default function VerifyPage() {
  return (
    <Suspense>
      <VerifyForm />
    </Suspense>
  );
}
