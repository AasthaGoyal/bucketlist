import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotForm } from "./ForgotForm";

// utility page: keep out of Google but let it follow links
export const metadata: Metadata = { title: "Reset password", robots: { index: false, follow: true } };

export default function ForgotPage() {
  return (
    <Suspense>
      <ForgotForm />
    </Suspense>
  );
}
