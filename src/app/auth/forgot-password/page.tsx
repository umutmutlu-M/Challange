import type { Metadata } from "next";
import { Suspense } from "react";
import { ForgotPasswordForm } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "Parolamı unuttum" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-80" />}>
      <ForgotPasswordForm />
    </Suspense>
  );
}
