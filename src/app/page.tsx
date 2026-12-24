import { Suspense } from "react";
import { Landing } from "@/components/landing";

export default function Home() {
  return (
    <Suspense fallback={null}>
      <Landing />
    </Suspense>
  );
}
