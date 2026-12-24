import { Suspense } from "react";
import { AppShell, ShellSkeleton } from "@/components/shell/app-shell";

// Signed-in area. Data is fetched in the browser (RLS-protected), so the server only
// prerenders the skeleton; AppShell redirects signed-out users to /auth/sign-in.
export default function AppLayout({ children }: { children: React.ReactNode }) {
  return (
    <Suspense fallback={<ShellSkeleton />}>
      <AppShell>{children}</AppShell>
    </Suspense>
  );
}
