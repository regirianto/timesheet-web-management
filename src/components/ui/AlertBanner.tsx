import { AlertCircle, CheckCircle2 } from "lucide-react";

interface AlertBannerProps {
  variant: "error" | "success";
  message: string;
  compact?: boolean;
  className?: string;
}

export function AlertBanner({
  variant,
  message,
  compact = false,
  className = "",
}: AlertBannerProps) {
  const isError = variant === "error";

  return (
    <div
      role={isError ? "alert" : "status"}
      className={`flex items-start gap-2.5 rounded-lg border ${
        compact ? "px-3 py-2 text-xs" : "px-3.5 py-2.5 text-sm"
      } ${
        isError
          ? "border-red-200 bg-red-50 text-red-800 dark:border-red-900/70 dark:bg-red-950/50 dark:text-red-200"
          : "border-teal-200 bg-teal-50 text-teal-900 dark:border-teal-800 dark:bg-teal-950/50 dark:text-teal-200"
      } ${className}`}
    >
      {isError ? (
        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600 dark:text-red-400" aria-hidden="true" />
      ) : (
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" aria-hidden="true" />
      )}
      <span>{message}</span>
    </div>
  );
}
