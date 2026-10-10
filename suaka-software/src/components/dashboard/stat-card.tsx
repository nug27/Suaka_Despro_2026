import * as React from "react";
import Link from "next/link";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

export interface StatMiniItem {
  label?: string;
  value: string | number;
  tone?: "success" | "warning" | "danger" | "neutral";
}

export interface StatCardProps {
  title: string;
  value: string | number;
  miniItems?: StatMiniItem[];
  actionHref?: string;
  actionLabel?: string;
  className?: string;
}

export function StatCard({
  title,
  value,
  miniItems,
  actionHref,
  actionLabel = "Lihat Semua",
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "flex h-auto flex-col rounded-xl border border-suaka-border bg-suaka-surface p-5 shadow-soft",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-[11px] font-semibold uppercase tracking-[0.08em] text-suaka-text-muted">
          {title}
        </h3>
        {actionHref ? (
          <Link
            href={actionHref}
            className="shrink-0 text-xs font-medium text-suaka-info transition-colors hover:text-[#1877c9] focus:outline-none focus:ring-2 focus:ring-suaka-primary/25"
          >
            {actionLabel} →
          </Link>
        ) : null}
      </div>

      <div className="mt-3 font-display text-4xl font-medium leading-none tracking-[-0.02em] tabular-nums text-suaka-text-main">
        {value}
      </div>

      {miniItems && miniItems.length > 0 ? (
        <div className="mt-3 flex w-full flex-wrap gap-x-3 gap-y-2 pt-3">
          {miniItems.map((item, index) => (
            <div
              key={`${item.label ?? "mini"}-${index}`}
              className="flex items-center gap-1.5 text-sm"
            >
              <span
                className={cn(
                  "h-2 w-2 shrink-0 rounded-full",
                  item.tone === "danger"
                    ? "bg-suaka-error"
                    : item.tone === "warning"
                      ? "bg-suaka-badge-red"
                      : item.tone === "neutral"
                        ? "border border-suaka-text-muted bg-transparent"
                        : "bg-suaka-primary",
                )}
                aria-hidden="true"
              />

              <span className="font-medium text-suaka-text">{item.value}</span>

              <span className="text-suaka-text-secondary">{item.label}</span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default StatCard;
