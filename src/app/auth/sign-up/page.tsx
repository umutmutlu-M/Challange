import type { Metadata } from "next";
import { Suspense } from "react";
import { SignUpForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Kayıt ol" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-80" />}>
      <SignUpForm />
    </Suspense>
  );
}
