import { Suspense } from "react";
import GalleryClient from "@/components/GalleryClient";

export const dynamic = "force-dynamic";

export default function HomePage() {
  return (
    <Suspense
      fallback={
        <div className="min-h-[100dvh] bg-[#EEF7FF] px-4 py-16 max-w-[1360px] mx-auto">
          <div className="h-8 w-56 rounded-lg bg-[#D6ECFF] animate-pulse mb-8" />
          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-5">
            {Array.from({ length: 8 }).map((_, i) => (
              <div key={i} className="space-y-2.5">
                <div className="aspect-[3/4] rounded-xl bg-[#D6ECFF] animate-pulse" />
                <div className="h-4 w-24 rounded bg-[#D6ECFF] animate-pulse" />
              </div>
            ))}
          </div>
        </div>
      }
    >
      <GalleryClient />
    </Suspense>
  );
}
