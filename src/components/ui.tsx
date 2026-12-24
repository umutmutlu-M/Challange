"use client";

import { AlertTriangle, X } from "lucide-react";
import Link from "next/link";
import { useEffect, useId, useRef, type ReactNode } from "react";
import { initials } from "@/lib/format";

export function Logo({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2 font-display font-medium tracking-tight text-ink">
      <svg width="26" height="26" viewBox="0 0 26 26" aria-hidden="true">
        <path d="M5 0h5l5 8h-4zM21 0h-5l-5 8h4z" fill="var(--color-brand)" opacity=".75" />
        <rect x="1" y="7" width="24" height="18" rx="5" fill="#fff" />
        <rect x="5" y="12.5" width="16" height="3" rx="1.5" fill="var(--color-on-brand)" />
        <rect x="5" y="18" width="9" height="3" rx="1.5" fill="var(--color-on-brand)" opacity=".6" />
      </svg>
      {!compact && <span className="whitespace-nowrap text-[0.92rem] leading-none sm:text-[1.12rem]">Networking Asistanı</span>}
    </span>
  );
}

export function Field({
  label,
  hint,
  error,
  optional,
  children,
  htmlFor,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  optional?: boolean;
  children: ReactNode;
  htmlFor?: string;
}) {
  return (
    <div>
      <label className="field-label" htmlFor={htmlFor}>
        {label}
        {optional && <span className="ml-1.5 font-normal text-ink-3">(isteğe bağlı)</span>}
      </label>
      {children}
      {error ? <p className="field-error" role="alert">{error}</p> : hint ? <p className="field-hint">{hint}</p> : null}
    </div>
  );
}

export function PageHeader({ title, description, actions }: { title: string; description?: ReactNode; actions?: ReactNode }) {
  return (
    <div className="mb-7 flex flex-wrap items-end justify-between gap-3">
      <div className="min-w-0">
        <h1 className="text-[1.98rem] font-normal sm:text-[2.41rem]">{title}</h1>
        {description && <p className="mt-1 max-w-[62ch] text-ink-2">{description}</p>}
      </div>
      {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
    </div>
  );
}

export function EmptyState({ icon, title, children, action }: { icon?: ReactNode; title: string; children?: ReactNode; action?: ReactNode }) {
  return (
    <div className="panel flex flex-col items-start gap-3 border-dashed p-6 sm:p-8">
      {icon && <div className="grid h-10 w-10 place-items-center rounded-[30%] bg-brand-wash text-brand">{icon}</div>}
      <div>
        <h3 className="text-[1.25rem] font-medium">{title}</h3>
        {children && <div className="mt-1 max-w-[60ch] text-ink-2">{children}</div>}
      </div>
      {action}
    </div>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="panel flex items-start gap-3 border-alert/30 bg-alert-wash p-4" role="alert">
      <AlertTriangle className="mt-0.5 h-5 w-5 shrink-0 text-alert" aria-hidden />
      <div className="flex-1">
        <p className="font-semibold text-alert">Veriler yüklenemedi</p>
        <p className="text-sm text-ink-2">{message}</p>
      </div>
      {onRetry && (
        <button className="btn btn-secondary btn-sm" onClick={onRetry}>
          Tekrar dene
        </button>
      )}
    </div>
  );
}

export function ListSkeleton({ rows = 3, height = 88 }: { rows?: number; height?: number }) {
  return (
    <div className="grid gap-3" aria-busy="true" aria-label="Yükleniyor">
      {Array.from({ length: rows }).map((_, i) => (
        <div key={i} className="skeleton" style={{ height }} />
      ))}
    </div>
  );
}

export function Avatar({ name, src, size = 40 }: { name: string; src?: string | null; size?: number }) {
  if (src) {
    // eslint-disable-next-line @next/next/no-img-element
    return <img src={src} alt="" width={size} height={size} className="shrink-0 rounded-[28%] object-cover" style={{ width: size, height: size }} />;
  }
  return (
    <span
      aria-hidden
      className="grid shrink-0 place-items-center rounded-[28%] bg-brand-wash font-display font-medium text-brand-ink"
      style={{ width: size, height: size, fontSize: size * 0.44 }}
    >
      {initials(name || "?") || "?"}
    </span>
  );
}

export function Tabs<T extends string>({
  tabs,
  value,
  onChange,
  label,
}: {
  tabs: { key: T; label: string; count?: number }[];
  value: T;
  onChange: (v: T) => void;
  label: string;
}) {
  return (
    <div role="tablist" aria-label={label} className="tabbar">
      {tabs.map((t) => (
        <button
          key={t.key}
          role="tab"
          type="button"
          aria-selected={value === t.key}
          className="tab"
          onClick={() => onChange(t.key)}
        >
          {t.label}
          {t.count !== undefined && <span className="ml-1.5 text-ink-3">{t.count}</span>}
        </button>
      ))}
    </div>
  );
}

/** Accessible modal built on <dialog>: focus trap, Esc to close, backdrop click closes. */
export function Dialog({
  open,
  onClose,
  title,
  description,
  children,
  wide = false,
}: {
  open: boolean;
  onClose: () => void;
  title: string;
  description?: ReactNode;
  children: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const d = ref.current;
    if (!d) return;
    if (open && !d.open) d.showModal();
    if (!open && d.open) d.close();
  }, [open]);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      onClick={(e) => {
        if (e.target === ref.current) onClose();
      }}
      style={{ width: `min(94vw, ${wide ? "44rem" : "32rem"})` }}
      className="m-auto max-h-[90dvh] rounded-[var(--radius-panel)] border border-line bg-surface p-0 text-ink shadow-2xl backdrop:bg-paper/70 backdrop:backdrop-blur-sm"
    >
      {open && (
        <div className="flex max-h-[90dvh] flex-col">
          <div className="flex items-start justify-between gap-4 border-b border-line px-5 py-4">
            <div>
              <h2 id={titleId} className="text-2xl font-medium">{title}</h2>
              {description && <p className="mt-0.5 text-sm text-ink-2">{description}</p>}
            </div>
            <button className="btn btn-ghost btn-icon -mr-2 -mt-1" onClick={onClose} aria-label="Kapat">
              <X className="h-5 w-5" />
            </button>
          </div>
          <div className="overflow-y-auto px-5 py-4">{children}</div>
        </div>
      )}
    </dialog>
  );
}

export function DemoNotice() {
  return (
    <p className="rounded-[var(--radius-control)] border border-wait/25 bg-wait-wash px-3 py-2 text-sm text-wait">
      Demo modu: veriler yalnız bu tarayıcıda saklanır, e-posta gönderilmez. Gerçek hesaplar için Supabase bağlantısını kurun (README).
    </p>
  );
}

export function TextLink({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link href={href} className="font-semibold text-brand underline-offset-4 hover:underline">
      {children}
    </Link>
  );
}

export function Spinner({ label = "Yükleniyor" }: { label?: string }) {
  return (
    <span role="status" aria-label={label} className="inline-block h-4 w-4 animate-spin rounded-full border-2 border-current border-r-transparent" />
  );
}
