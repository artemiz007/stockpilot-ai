import * as React from "react";
import { cn } from "@/lib/utils";

export function Table({ className, children }: { className?: string; children: React.ReactNode }) {
  return (
    <div className={cn("w-full overflow-x-auto", className)}>
      <table className="w-full caption-bottom text-sm">{children}</table>
    </div>
  );
}

export function THead({ children }: { children: React.ReactNode }) {
  return <thead className="border-b border-border">{children}</thead>;
}

export function TBody({ children }: { children: React.ReactNode }) {
  return <tbody className="divide-y divide-border">{children}</tbody>;
}

export function TR({ className, children }: { className?: string; children: React.ReactNode }) {
  return <tr className={cn("transition-colors hover:bg-muted/50", className)}>{children}</tr>;
}

export function TH({ className, children, align = "left" }: { className?: string; children?: React.ReactNode; align?: "left" | "right" | "center" }) {
  return (
    <th className={cn("px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wide text-muted-foreground", `text-${align}`, className)}>
      {children}
    </th>
  );
}

export function TD({ className, children, align = "left" }: { className?: string; children?: React.ReactNode; align?: "left" | "right" | "center" }) {
  return <td className={cn("px-4 py-3 align-middle", `text-${align}`, className)}>{children}</td>;
}

export function EmptyState({ title, description, action }: { title: string; description: string; action?: React.ReactNode }) {
  return (
    <div className="flex flex-col items-center justify-center gap-2 px-6 py-12 text-center">
      <p className="text-sm font-medium">{title}</p>
      <p className="max-w-md text-xs text-muted-foreground">{description}</p>
      {action ? <div className="pt-2">{action}</div> : null}
    </div>
  );
}
