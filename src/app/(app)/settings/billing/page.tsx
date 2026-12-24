import { Suspense } from "react";
import { BillingView } from "./billing-view";

export default function BillingPage() {
  return (
    <Suspense fallback={<div className="skeleton h-80" />}>
      <BillingView />
    </Suspense>
  );
}
