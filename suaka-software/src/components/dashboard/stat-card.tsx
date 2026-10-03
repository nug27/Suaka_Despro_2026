import * as React from "react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

export interface StatMiniItem {
  label?: string;
  value: string | number;
  tone?: "success" | "warning" | "danger";
}

export interface StatCardProps {
  title: string;
  value: string | number;
  linkLabel?: string;
  miniItems?: StatMiniItem[];
  className?: string;
}

export function StatCard({
  title,
  value,
  linkLabel = "Lihat Semua",
  miniItems,
  className,
}: StatCardProps) {
  return (
    <div
      className={cn(
        "flex flex-col gap-6 rounded-xl border border-[#D0D5DD] bg-white p-7",
        className,
      )}
    >
      <div className="flex items-center justify-between gap-4">
        <h3
          className="text-sm font-semibold uppercase tracking-[-0.5px] text-[#7A7A7A]"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          {title}
        </h3>

        <a
          href="#"
          className="text-sm font-medium text-[#2194F3] hover:underline"
          style={{ fontFamily: "var(--font-inter)" }}
        >
          {linkLabel}
        </a>
      </div>

      <div
        className="text-5xl font-medium tracking-[-2px] text-[#242424]"
        style={{ fontFamily: "var(--font-inter)" }}
      >
        {value}
      </div>

      {miniItems && miniItems.length > 0 ? (
        <div className="flex w-full gap-3">
          {miniItems.map((item, index) => (
            <div
              key={`${item.label ?? "mini"}-${index}`}
              className="flex w-full flex-col items-start gap-2 rounded-lg border border-[#F2F2F2] p-3"
            >
              <div className="flex items-center gap-2">
                <span
                  className={cn(
                    "h-1.5 w-1.5 rounded-full",
                    item.tone === "danger"
                      ? "bg-[#E53835]"
                      : item.tone === "warning"
                        ? "bg-[#FF7C79]"
                        : "bg-[#4CAF4F]",
                  )}
                  aria-hidden="true"
                />
                <span
                  className="text-sm font-semibold uppercase tracking-[-0.5px] text-[#7A7A7A]"
                  style={{ fontFamily: "var(--font-inter)" }}
                >
                  {item.label}
                </span>
              </div>

              <span
                className="text-2xl font-medium text-[#242424]"
                style={{ fontFamily: "var(--font-inter)" }}
              >
                {item.value}
              </span>
            </div>
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default StatCard;
