import type { Metadata } from "next";

// utility page: keep out of Google but let it follow links
export const metadata: Metadata = { title: "Sign up", robots: { index: false, follow: true } };

export default function SignupLayout({ children }: { children: React.ReactNode }) {
  return children;
}
