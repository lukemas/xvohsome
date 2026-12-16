"use client";

import type { ButtonHTMLAttributes, InputHTMLAttributes, ReactNode, SelectHTMLAttributes, TextareaHTMLAttributes } from "react";

export function PageHeader({
  eyebrow,
  title,
  description,
  actions,
}: {
  eyebrow?: string;
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="mb-6 flex flex-col gap-4 border-b border-white/8 pb-5 md:flex-row md:items-end md:justify-between">
      <div>
        {eyebrow ? (
          <p className="mb-1 text-[11px] uppercase tracking-[0.22em] text-[#a894b0]">{eyebrow}</p>
        ) : null}
        <h1 className="text-2xl font-semibold tracking-tight text-[#ece8e4]">{title}</h1>
        {description ? <p className="mt-2 max-w-2xl text-sm leading-6 text-[#9a958f]">{description}</p> : null}
      </div>
      {actions ? <div className="flex flex-wrap gap-2">{actions}</div> : null}
    </div>
  );
}

export function Panel({ children, className = "" }: { children: ReactNode; className?: string }) {
  return (
    <section className={`rounded-2xl border border-white/8 bg-[#1b1b1f] p-4 shadow-[0_12px_40px_rgba(0,0,0,0.22)] ${className}`}>
      {children}
    </section>
  );
}

export function Button({
  children,
  variant = "primary",
  className = "",
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & { variant?: "primary" | "ghost" | "danger" }) {
  const styles =
    variant === "primary"
      ? "bg-[#8d7a98] text-[#141416] hover:bg-[#a894b0]"
      : variant === "danger"
        ? "border border-[#8a5a62] text-[#e2c4c8] hover:bg-[#3a2428]"
        : "border border-white/10 text-[#d8d2cc] hover:bg-white/5";
  return (
    <button
      className={`inline-flex items-center justify-center rounded-xl px-3.5 py-2 text-sm transition disabled:cursor-not-allowed disabled:opacity-50 ${styles} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Field({ label, children, hint }: { label: string; children: ReactNode; hint?: string }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-xs uppercase tracking-[0.16em] text-[#8f8a86]">{label}</span>
      {children}
      {hint ? <span className="mt-1 block text-xs text-[#7d7874]">{hint}</span> : null}
    </label>
  );
}

const control =
  "w-full rounded-xl border border-white/10 bg-[#141416] px-3 py-2 text-sm text-[#ece8e4] outline-none transition placeholder:text-[#6f6b67] focus:border-[#a894b0]/70";

export function Input(props: InputHTMLAttributes<HTMLInputElement>) {
  return <input className={control} {...props} />;
}

export function Textarea(props: TextareaHTMLAttributes<HTMLTextAreaElement>) {
  return <textarea className={`${control} min-h-28`} {...props} />;
}

export function Select(props: SelectHTMLAttributes<HTMLSelectElement>) {
  return <select className={control} {...props} />;
}

export function LoadingState({ label = "Loading" }: { label?: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-[#1b1b1f] px-4 py-10 text-center text-sm text-[#9a958f]">
      {label}…
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-2xl border border-[#8a5a62]/50 bg-[#24181b] px-4 py-6 text-sm text-[#e2c4c8]">
      <p>{message}</p>
      {onRetry ? (
        <Button className="mt-3" variant="ghost" onClick={onRetry} type="button">
          Try again
        </Button>
      ) : null}
    </div>
  );
}

export function EmptyState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-dashed border-white/10 px-4 py-8 text-center">
      <p className="text-sm text-[#d8d2cc]">{title}</p>
      <p className="mt-2 text-sm text-[#8f8a86]">{detail}</p>
    </div>
  );
}

export function UnavailableState({ title, detail }: { title: string; detail: string }) {
  return (
    <div className="rounded-2xl border border-white/8 bg-[#18181c] px-4 py-4">
      <div className="flex items-center justify-between gap-3">
        <p className="text-sm text-[#d8d2cc]">{title}</p>
        <span className="rounded-full border border-white/10 px-2 py-0.5 text-[10px] uppercase tracking-[0.16em] text-[#a894b0]">
          Unavailable
        </span>
      </div>
      <p className="mt-2 text-sm leading-6 text-[#8f8a86]">{detail}</p>
    </div>
  );
}

export function StatusPill({ children }: { children: ReactNode }) {
  return (
    <span className="rounded-full border border-white/10 px-2 py-0.5 text-[11px] uppercase tracking-[0.14em] text-[#cfc6d4]">
      {children}
    </span>
  );
}
