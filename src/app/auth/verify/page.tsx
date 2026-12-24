import type { Metadata } from "next";
import { Suspense } from "react";
import { VerifyNotice } from "@/components/auth/auth-forms";

export const metadata: Metadata = { title: "E-posta doğrulama" };

export default function Page() {
  return (
    <Suspense fallback={<div className="skeleton h-80" />}>
      <VerifyNotice />
    </Suspense>
  );
}
