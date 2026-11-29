"use client";

import { useFormStatus } from "react-dom";
import { AlertTriangle, CheckCircle2, Info, Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button, type ButtonProps } from "@/components/ui/button";

export function Banner({ tone = "info", children, className }: { tone?: "info" | "success" | "warning" | "danger"; children: React.ReactNode; className?: string }) {
  const map = {
    info: { cls: "bg-info-soft text-info border-info/30", Icon: Info },
    success: { cls: "bg-success-soft text-success border-success/30", Icon: CheckCircle2 },
    warning: { cls: "bg-warning-soft text-warning border-warning/30", Icon: AlertTriangle },
    danger: { cls: "bg-danger-soft text-danger border-danger/30", Icon: AlertTriangle },
  } as const;
  const { cls, Icon } = map[tone];
  return (
    <div className={cn("flex items-start gap-2 rounded-lg border px-3 py-2 text-xs", cls, className)} role="status">
      <Icon className="mt-0.5 h-3.5 w-3.5 shrink-0" />
      <div className="leading-relaxed">{children}</div>
    </div>
  );
}

export function SubmitButton({ children, className, ...props }: ButtonProps) {
  const { pending } = useFormStatus();
  return (
    <Button type="submit" disabled={pending} className={className} {...props}>
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null}
      {children}
    </Button>
  );
}

export function Spinner({ className }: { className?: string }) {
  return <Loader2 className={cn("h-4 w-4 animate-spin", className)} />;
}
