import type { ReactNode } from "react";
import { cn } from "@/lib/utils";

/** Shadcn UI Kit–inspired primitives (free template styling, no Pro assets). */
export function AdminShell({ children }: { children: ReactNode }) {
  return (
    <div className="admin-shadcn flex min-h-dvh bg-zinc-50 text-zinc-900 antialiased" style={{ fontFamily: "Inter, system-ui, sans-serif" }}>
      {children}
    </div>
  );
}

export function AdminSidebar({ children }: { children: ReactNode }) {
  return (
    <aside className="hidden w-64 shrink-0 border-r border-zinc-200 bg-white md:flex md:flex-col">
      {children}
    </aside>
  );
}

export function AdminMain({ children }: { children: ReactNode }) {
  return <main className="flex min-w-0 flex-1 flex-col">{children}</main>;
}

export function AdminTopBar({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <header className="flex h-14 items-center justify-between border-b border-zinc-200 bg-white px-4 md:px-6">
      <h1 className="text-sm font-semibold tracking-tight text-zinc-900">{title}</h1>
      {children}
    </header>
  );
}

export function AdminContent({ children }: { children: ReactNode }) {
  return <div className="flex-1 overflow-auto p-4 md:p-6">{children}</div>;
}

export function Card({ className, children }: { className?: string; children: ReactNode }) {
  return <div className={cn("rounded-xl border border-zinc-200 bg-white shadow-sm", className)}>{children}</div>;
}

export function CardHeader({ title, description }: { title: string; description?: string }) {
  return (
    <div className="border-b border-zinc-100 px-4 py-3 md:px-5">
      <h2 className="text-sm font-semibold text-zinc-900">{title}</h2>
      {description ? <p className="mt-0.5 text-xs text-zinc-500">{description}</p> : null}
    </div>
  );
}

export function KpiGrid({ children }: { children: ReactNode }) {
  return <div className="grid gap-4 sm:grid-cols-3">{children}</div>;
}

export function Kpi({ label, value }: { label: string; value: string | number }) {
  return (
    <Card className="p-4">
      <p className="text-xs font-medium uppercase tracking-wide text-zinc-500">{label}</p>
      <p className="mt-2 text-2xl font-semibold tabular-nums text-zinc-900">{value}</p>
    </Card>
  );
}

export function Button({
  className,
  variant = "default",
  type = "button",
  disabled,
  onClick,
  children,
}: {
  className?: string;
  variant?: "default" | "outline" | "ghost";
  type?: "button" | "submit";
  disabled?: boolean;
  onClick?: () => void;
  children: ReactNode;
}) {
  const base =
    "inline-flex items-center justify-center rounded-md px-3 py-2 text-sm font-medium transition-colors disabled:opacity-50";
  const styles =
    variant === "outline"
      ? "border border-zinc-300 bg-white text-zinc-900 hover:bg-zinc-50"
      : variant === "ghost"
        ? "text-zinc-700 hover:bg-zinc-100"
        : "bg-zinc-900 text-white hover:bg-zinc-800";
  return (
    <button type={type} disabled={disabled} onClick={onClick} className={cn(base, styles, className)}>
      {children}
    </button>
  );
}

export function Input(props: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={cn(
        "w-full rounded-md border border-zinc-300 bg-white px-3 py-2 text-sm text-zinc-900 placeholder:text-zinc-400 focus:border-zinc-900 focus:outline-none focus:ring-1 focus:ring-zinc-900",
        props.className,
      )}
    />
  );
}

export function Label({ children, htmlFor }: { children: ReactNode; htmlFor?: string }) {
  return (
    <label htmlFor={htmlFor} className="mb-1 block text-xs font-medium text-zinc-600">
      {children}
    </label>
  );
}

export function Table({ children }: { children: ReactNode }) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[32rem] border-collapse text-left text-sm">{children}</table>
    </div>
  );
}

export function Th({ children }: { children: ReactNode }) {
  return <th className="border-b border-zinc-200 px-3 py-2 text-xs font-semibold uppercase tracking-wide text-zinc-500">{children}</th>;
}

export function Td({ children }: { children: ReactNode }) {
  return <td className="border-b border-zinc-100 px-3 py-2 text-zinc-800">{children}</td>;
}

export function Badge({ children, tone = "default" }: { children: ReactNode; tone?: "default" | "ok" | "warn" }) {
  const cls =
    tone === "ok"
      ? "bg-emerald-50 text-emerald-800 ring-emerald-200"
      : tone === "warn"
        ? "bg-amber-50 text-amber-900 ring-amber-200"
        : "bg-zinc-100 text-zinc-700 ring-zinc-200";
  return <span className={cn("inline-flex rounded-full px-2 py-0.5 text-xs font-medium ring-1 ring-inset", cls)}>{children}</span>;
}