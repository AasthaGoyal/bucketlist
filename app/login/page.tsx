import type { Metadata } from "next";
import { Suspense } from "react";
import { LoginForm } from "./LoginForm";

// utility page: keep out of Google but let it follow links
export const metadata: Metadata = { title: "Log in", robots: { index: false, follow: true } };

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
