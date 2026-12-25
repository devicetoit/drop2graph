import type { ComponentProps, ReactNode } from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "../lib/utils";

const BUTTON_VARIANTS = {
  primary: "bg-accent text-white hover:bg-accent-deep",
  outline: "border border-edge bg-paper hover:bg-accent-wash",
  ghost: "text-ink-soft hover:bg-accent-wash hover:text-ink",
};

interface ButtonProps extends ComponentProps<"button"> {
  variant?: keyof typeof BUTTON_VARIANTS;
}

export const Button = ({ variant = "outline", className, ...props }: ButtonProps) => (
  <button
    type="button"
    className={cn(
      "inline-flex h-9 shrink-0 items-center justify-center gap-2 rounded px-3 text-sm whitespace-nowrap transition-colors disabled:pointer-events-none disabled:opacity-40",
      BUTTON_VARIANTS[variant],
      className
    )}
    {...props}
  />
);

/** アイコンだけのボタン。label は読み上げとツールチップに使う */
export const IconButton = ({ label, className, ...props }: ButtonProps & { label: string }) => (
  <Button variant="ghost" aria-label={label} title={label} className={cn("w-9 px-0", className)} {...props} />
);

export const Select = ({ className, ...props }: ComponentProps<"select">) => (
  <div className="relative">
    <select
      className={cn(
        "h-9 w-full appearance-none truncate rounded border border-edge bg-paper pr-8 pl-2.5 text-sm",
        className
      )}
      {...props}
    />
    <ChevronDown className="pointer-events-none absolute top-1/2 right-2 size-4 -translate-y-1/2 text-ink-soft" />
  </div>
);

export const Field = ({ label, className, children }: { label: string; className?: string; children: ReactNode }) => (
  <label className={cn("block min-w-0", className)}>
    <span className="mb-1 block text-xs text-ink-soft">{label}</span>
    {children}
  </label>
);

export const Toggle = ({ pressed, className, ...props }: ButtonProps & { pressed: boolean }) => (
  <Button
    aria-pressed={pressed}
    className={cn(pressed && "border-accent bg-accent text-white hover:bg-accent-deep", className)}
    {...props}
  />
);
