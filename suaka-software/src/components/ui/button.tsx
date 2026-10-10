import * as React from "react";

const cn = (...classes: Array<string | false | null | undefined>) =>
  classes.filter(Boolean).join(" ");

type ButtonVariant = "primary" | "outline" | "danger" | "ghost" | "secondary";
type ButtonSize = "default" | "lg";

export interface ButtonProps extends React.ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: ButtonVariant;
  size?: ButtonSize;
}

const variantClasses: Record<ButtonVariant, string> = {
  primary:
    "bg-[#4CAF4F] text-white shadow-sm hover:bg-[#3f963f] focus-visible:ring-[#4CAF4F]",
  outline:
    "border border-[#4CAF4F] bg-white text-[#4CAF4F] hover:bg-[#F1F8F2] focus-visible:ring-[#4CAF4F]",
  danger:
    "bg-[#E53835] text-white shadow-sm hover:bg-[#ce2e2b] focus-visible:ring-[#E53835]",
  ghost:
    "bg-transparent text-[#1D2939] hover:bg-[#F5F7FA] focus-visible:ring-[#D0D5DD]",
  secondary:
    "bg-[#263238] text-white shadow-sm hover:bg-[#1e272b] focus-visible:ring-[#263238]",
};

const sizeClasses: Record<ButtonSize, string> = {
  default: "h-10 px-4 py-2 text-sm",
  lg: "h-12 px-5 py-3 text-base",
};

export function Button({
  className,
  variant = "primary",
  size = "default",
  type = "button",
  ...props
}: ButtonProps) {
  return (
    <button
      type={type}
      className={cn(
        "inline-flex items-center justify-center gap-2 rounded-lg font-medium transition-colors duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-offset-2 disabled:pointer-events-none disabled:opacity-50",
        "font-[family-name:var(--font-kumbh)]",
        variantClasses[variant],
        sizeClasses[size],
        className,
      )}
      {...props}
    />
  );
}

export default Button;
