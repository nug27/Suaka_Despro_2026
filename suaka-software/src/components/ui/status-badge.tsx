import * as React from "react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

type BadgeStatus =
  | "Aktif"
  | "Normal"
  | "Stress"
  | "Tidak Aktif"
  | "active"
  | "normal"
  | "stress"
  | "inactive";

export interface StatusBadgeProps extends React.HTMLAttributes<HTMLSpanElement> {
  status: BadgeStatus | string;
  showDot?: boolean;
}

const statusStyles: Record<string, { badge: string; dot: string }> = {
  aktif: { badge: "bg-[#C8E6C9] text-[#1D2939]", dot: "bg-[#4CAF4F]" },
  normal: { badge: "bg-[#C8E6C9] text-[#1D2939]", dot: "bg-[#4CAF4F]" },
  active: { badge: "bg-[#C8E6C9] text-[#1D2939]", dot: "bg-[#4CAF4F]" },
  stress: { badge: "bg-[#FF7C79] text-[#1D2939]", dot: "bg-[#E53835]" },
  "tidak aktif": { badge: "bg-[#F5F7FA] text-[#1D2939]", dot: "bg-[#98A2B3]" },
  inactive: { badge: "bg-[#F5F7FA] text-[#1D2939]", dot: "bg-[#98A2B3]" },
};

export function StatusBadge({
  status,
  showDot = false,
  className,
  ...props
}: StatusBadgeProps) {
  const normalizedStatus = status.toLowerCase();
  const matchedStyle = statusStyles[normalizedStatus] ?? {
    badge: "bg-[#F5F7FA] text-[#1D2939]",
    dot: "bg-[#98A2B3]",
  };

  return (
    <span
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-full px-3 py-1 text-xs font-semibold leading-none w-fit",
        "font-[family-name:var(--font-kumbh)]",
        matchedStyle.badge,
        className,
      )}
      {...props}
    >
      {showDot ? (
        <span
          aria-hidden="true"
          className={cn(
            "inline-block rounded-full",
            "h-1.5 w-1.5",
            matchedStyle.dot,
          )}
        />
      ) : null}
      {status}
    </span>
  );
}

export default StatusBadge;
