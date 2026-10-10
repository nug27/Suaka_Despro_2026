import * as React from "react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

export function Table({
  className,
  ...props
}: React.TableHTMLAttributes<HTMLTableElement>) {
  return (
    <div className="overflow-hidden  bg-white">
      <table className={cn("w-full border-collapse", className)} {...props} />
    </div>
  );
}

export function TableHeader({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <thead className={cn("bg-white", className)} {...props} />;
}

export function TableBody({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableSectionElement>) {
  return <tbody className={cn("bg-white", className)} {...props} />;
}

export function TableRow({
  className,
  ...props
}: React.HTMLAttributes<HTMLTableRowElement>) {
  return (
    <tr
      className={cn("last:border-0 transition-colors", className)}
      {...props}
    />
  );
}

type TableHeadProps = React.ThHTMLAttributes<HTMLTableCellElement> & {
  align?: "left" | "center" | "right";
};

export function TableHead({
  className,
  align = "left",
  ...props
}: TableHeadProps) {
  return (
    <th
      className={cn(
        "border-b border-suaka-border bg-suaka-surface px-4 py-3 text-[11px] font-semibold uppercase tracking-[0.08em] text-suaka-text-muted sm:px-6",
        align === "left" && "text-left",
        align === "center" && "text-center",
        align === "right" && "text-right",
        className,
      )}
      {...props}
    />
  );
}

export function TableCell({
  className,
  ...props
}: React.TdHTMLAttributes<HTMLTableCellElement>) {
  return (
    <td
      className={cn(
        "border-b border-suaka-border px-4 py-4 text-sm font-normal text-suaka-text-main sm:px-6",
        className,
      )}
      {...props}
    />
  );
}

export function TableActionCell({
  children,
  className,
}: {
  children: React.ReactNode;
  className?: string;
}) {
  return (
    <TableCell className={cn("w-24 text-center", className)}>
      <div className="flex items-center justify-center gap-6">{children}</div>
    </TableCell>
  );
}

export default Table;
