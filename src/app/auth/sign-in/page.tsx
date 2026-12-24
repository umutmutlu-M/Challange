import type { Metadata } from "next";
import { Suspense } from "react";
import { SignInForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Giriş yap" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-80" />}>
      <SignInForm />
    </Suspense>
  );
}
