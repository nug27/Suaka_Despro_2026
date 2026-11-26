"use client";

import * as React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

export interface PaginationProps {
  currentPage?: number;
  totalPages?: number;
  className?: string;
  onPageChange?: (page: number) => void;
  onPrev?: () => void;
  onNext?: () => void;
}

export function Pagination({
  currentPage = 1,
  totalPages = 10,
  className,
  onPageChange,
  onPrev,
  onNext,
}: PaginationProps) {
  const pages: Array<number | "ellipsis"> = React.useMemo(() => {
    if (totalPages <= 5) {
      return Array.from({ length: totalPages }, (_, index) => index + 1);
    }

    if (currentPage <= 3) {
      return [1, 2, 3, "ellipsis", totalPages];
    }

    if (currentPage >= totalPages - 2) {
      return [1, "ellipsis", totalPages - 2, totalPages - 1, totalPages];
    }

    return [1, "ellipsis", currentPage, "ellipsis", totalPages];
  }, [currentPage, totalPages]);

  return (
    <div
      className={cn(
        "flex items-center justify-center border-t border-suaka-border px-4 py-3 sm:px-5",
        className,
      )}
    >
      <div className="flex items-center gap-3">
        <button
          type="button"
          onClick={onPrev}
          aria-label="Halaman sebelumnya"
          disabled={currentPage <= 1}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-suaka-border bg-suaka-surface text-suaka-text-main transition-colors hover:bg-suaka-badge-gray disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowLeft className="h-4 w-4" />
        </button>

        {onPageChange ? (
          <div className="flex items-center gap-2">
            {pages.map((page, index) =>
              page === "ellipsis" ? (
                <span key={`ellipsis-${index}`} className="inline-flex h-9 min-w-5 items-center justify-center px-1 text-sm text-suaka-text-muted" aria-hidden="true">
                  ...
                </span>
              ) : (
                <button
                  key={page}
                  type="button"
                  onClick={() => onPageChange(page)}
                  aria-current={currentPage === page ? "page" : undefined}
                  aria-label={`Halaman ${page}`}
                  className={cn(
                    "inline-flex h-9 min-w-9 items-center justify-center rounded-lg px-2 text-sm font-medium transition-colors focus:outline-none focus:ring-2 focus:ring-suaka-primary/25",
                    currentPage === page
                      ? "bg-[#F1F8F2] text-[#317d34]"
                      : "text-suaka-text-muted hover:bg-slate-50 hover:text-suaka-text-main",
                  )}
                >
                  {page}
                </button>
              ),
            )}
          </div>
        ) : (
          <p className="px-2 text-sm text-[#344054]">
            Halaman {currentPage} dari {totalPages}
          </p>
        )}

        <button
          type="button"
          onClick={onNext}
          aria-label="Halaman berikutnya"
          disabled={currentPage >= totalPages}
          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-suaka-border bg-suaka-surface text-suaka-text-main transition-colors hover:bg-suaka-badge-gray disabled:cursor-not-allowed disabled:opacity-40"
        >
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </div>
  );
}

export default Pagination;
