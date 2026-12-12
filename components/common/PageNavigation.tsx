/**
 * @file PageNavigation Component - Previous/next links for server-paginated lists.
 */

import { ChevronLeft, ChevronRight } from "lucide-react";
import Link from "next/link";

const PAGE_LINK_CLASS =
  "inline-flex items-center gap-1.5 rounded-xl border border-[#C4DEC9] bg-[#FEFEFE] px-3.5 py-2 text-xs font-semibold text-[#355242] hover:bg-[#EBF4EC] transition-colors";

export function PageNavigation({
  label,
  page,
  totalPages,
  hrefForPage,
}: {
  readonly label: string;
  readonly page: number;
  readonly totalPages: number;
  readonly hrefForPage: (page: number) => string;
}) {
  if (totalPages <= 1) {
    return null;
  }

  return (
    <nav aria-label={label} className="flex items-center justify-between gap-3">
      {page > 1 ? (
        <Link href={hrefForPage(page - 1)} className={PAGE_LINK_CLASS}>
          <ChevronLeft size={14} aria-hidden="true" />
          <span>Sebelumnya</span>
        </Link>
      ) : (
        <span />
      )}
      <p className="font-mono text-xs tabular-nums text-[#355242]">
        Halaman {page} dari {totalPages}
      </p>
      {page < totalPages ? (
        <Link href={hrefForPage(page + 1)} className={PAGE_LINK_CLASS}>
          <span>Berikutnya</span>
          <ChevronRight size={14} aria-hidden="true" />
        </Link>
      ) : (
        <span />
      )}
    </nav>
  );
}
