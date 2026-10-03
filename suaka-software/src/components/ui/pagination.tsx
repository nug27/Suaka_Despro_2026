import * as React from "react";
import { ArrowLeft, ArrowRight } from "lucide-react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

export interface PaginationProps {
  currentPage?: number;
  totalPages?: number;
  className?: string;
  onPrev?: () => void;
  onNext?: () => void;
}

export function Pagination({
  currentPage = 1,
  totalPages = 10,
  className,
  onPrev,
  onNext,
}: PaginationProps) {
  return (
    <div
      className={cn("flex items-center justify-center gap-6 p-6", className)}
    >
      <button
        type="button"
        onClick={onPrev}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D0D5DD] bg-white py-2.5 px-4 text-sm font-semibold text-[#344054] shadow-sm transition-colors hover:bg-[#F5F7FA]"
      >
        <ArrowLeft className="h-4 w-4" />
      </button>

      <p className="text-sm font-normal text-[#344054]">
        {currentPage} dari {totalPages}
      </p>

      <button
        type="button"
        onClick={onNext}
        className="inline-flex items-center justify-center gap-2 rounded-lg border border-[#D0D5DD] bg-white py-2.5 px-4 text-sm font-semibold text-[#344054] shadow-sm transition-colors hover:bg-[#F5F7FA]"
      >
        <ArrowRight className="h-4 w-4" />
      </button>
    </div>
  );
}

export default Pagination;
