import { Suspense } from "react";
import SessionHistory from "@/components/admin/SessionHistory";

export default function SessionsPage() {
  return (
    <Suspense>
      <SessionHistory />
    </Suspense>
  );
}
