import * as React from "react";
import { ChevronDown } from "lucide-react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

export interface SelectFieldProps extends React.SelectHTMLAttributes<HTMLSelectElement> {
  label?: string;
  error?: string;
  containerClassName?: string;
  labelClassName?: string;
  selectClassName?: string;
  errorClassName?: string;
}

export function SelectField({
  label,
  error,
  id,
  className,
  containerClassName,
  labelClassName,
  selectClassName,
  errorClassName,
  children,
  ...props
}: SelectFieldProps) {
  const selectId = id ?? label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className={cn("flex flex-col gap-2", containerClassName)}>
      {label ? (
        <label
          htmlFor={selectId}
          className={cn(
            "text-sm font-semibold text-[#1D2939]",
            "font-[family-name:var(--font-kumbh)]",
            labelClassName,
          )}
        >
          {label}
        </label>
      ) : null}

      <div className="relative">
        <select
          id={selectId}
          className={cn(
            "h-12 w-full appearance-none rounded-lg border border-[#D0D5DD] bg-white px-4 pr-10 text-base text-[#1D2939] placeholder:text-[#98A2B3] focus:border-[#4CAF4F] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F5F7FA]",
            "font-[family-name:var(--font-kumbh)]",
            error ? "border-[#E53835]" : "",
            className,
            selectClassName,
          )}
          {...props}
        >
          {children}
        </select>

        <ChevronDown className="pointer-events-none absolute right-4 top-1/2 h-4 w-4 -translate-y-1/2 text-[#7A7A7A]" />
      </div>

      {error ? (
        <p className={cn("text-xs font-medium text-[#E53835]", errorClassName)}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default SelectField;
