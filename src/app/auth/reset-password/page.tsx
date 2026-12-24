import type { Metadata } from "next";
import { Suspense } from "react";
import { ResetPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Yeni parola" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-80" />}>
      <ResetPasswordForm />
    </Suspense>
  );
}
