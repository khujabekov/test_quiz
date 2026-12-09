import { Suspense } from "react";
import PlayView from "@/components/play/PlayView";

export default function PlayPage() {
  return (
    <Suspense>
      <PlayView />
    </Suspense>
  );
}
