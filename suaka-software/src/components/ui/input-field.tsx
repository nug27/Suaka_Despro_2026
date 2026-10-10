import * as React from "react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

export interface InputFieldProps extends React.InputHTMLAttributes<HTMLInputElement> {
  label?: string;
  error?: string;
  containerClassName?: string;
  labelClassName?: string;
  inputClassName?: string;
  errorClassName?: string;
}

export function InputField({
  label,
  error,
  id,
  className,
  containerClassName,
  labelClassName,
  inputClassName,
  errorClassName,
  ...props
}: InputFieldProps) {
  const inputId = id ?? label?.toLowerCase().replace(/\s+/g, "-");

  return (
    <div className={cn("flex flex-col gap-2", containerClassName)}>
      {label ? (
        <label
          htmlFor={inputId}
          className={cn(
            "text-sm font-semibold text-[#1D2939]",
            "font-[family-name:var(--font-kumbh)]",
            labelClassName,
          )}
        >
          {label}
        </label>
      ) : null}

      <input
        id={inputId}
        className={cn(
          "h-12 w-full rounded-lg border border-[#D0D5DD] bg-white px-4 text-base text-[#1D2939] placeholder:text-[#98A2B3] placeholder:text-sm placeholder:font-normal focus:border-[#4CAF4F] focus:outline-none disabled:cursor-not-allowed disabled:bg-[#F5F7FA]",
          "font-[family-name:var(--font-kumbh)]",
          error ? "border-[#E53835]" : "",
          className,
          inputClassName,
        )}
        {...props}
      />

      {error ? (
        <p className={cn("text-xs font-medium text-[#E53835]", errorClassName)}>
          {error}
        </p>
      ) : null}
    </div>
  );
}

export default InputField;
