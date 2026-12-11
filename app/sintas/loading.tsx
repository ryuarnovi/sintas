/**
 * @file Authenticated App Loading UI - Skeleton rendered inside the /sintas shell so navigation stays visible while a page streams.
 */

import { AppPageSkeleton } from "@/components/feedback/PageSkeletons";

export default function SintasLoading() {
  return (
    <div className="w-full px-4 sm:px-6 lg:px-8 py-6">
      <AppPageSkeleton />
    </div>
  );
}
