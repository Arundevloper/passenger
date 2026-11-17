"use client";

import { useEffect, useRef, useState, type FormEvent, type ReactNode } from "react";
import { CloseIcon } from "@/components/icons";

/** Accessible modal built on <dialog>. Full-screen on phones, centred card on desktop. */
export function Modal({
  title,
  subtitle,
  onClose,
  onSubmit,
  children,
  footer,
  wide,
}: {
  title: string;
  subtitle?: string;
  onClose: () => void;
  onSubmit: (e: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
  footer: ReactNode;
  wide?: boolean;
}) {
  const ref = useRef<HTMLDialogElement>(null);

  useEffect(() => {
    const d = ref.current;
    if (d && !d.open) d.showModal();
  }, []);

  return (
    <dialog
      ref={ref}
      onClose={onClose}
      className={`m-auto h-full max-h-full w-full max-w-full bg-paper p-0 text-ink shadow-2xl backdrop:bg-maroon-900/50 backdrop:backdrop-blur-[2px] sm:h-auto sm:max-h-[92vh] sm:rounded-2xl ${
        wide ? "sm:max-w-4xl" : "sm:max-w-xl"
      }`}
    >
      <form onSubmit={onSubmit} className="flex h-full flex-col sm:max-h-[92vh]">
        <header className="flex items-start gap-3 border-b border-line px-5 py-4">
          <div className="min-w-0 flex-1">
            <h2 className="font-display text-2xl font-bold text-maroon-900">{title}</h2>
            {subtitle && <p className="text-sm text-muted">{subtitle}</p>}
          </div>
          <button
            type="button"
            onClick={() => ref.current?.close()}
            className="grid size-10 place-items-center rounded-lg text-muted hover:bg-maroon-50 hover:text-maroon-700"
            aria-label="Close"
          >
            <CloseIcon />
          </button>
        </header>
        <div className="flex-1 overflow-y-auto px-5 py-5">{children}</div>
        <footer className="flex flex-wrap items-center gap-2 border-t border-line bg-ivory/60 px-5 py-3">{footer}</footer>
      </form>
    </dialog>
  );
}

/** Two-tap delete: avoids blocking browser confirm() popups. */
export function ConfirmButton({
  onConfirm,
  children,
  confirmLabel = "Tap again to delete",
  className = "btn-danger",
  disabled,
}: {
  onConfirm: () => void;
  children: ReactNode;
  confirmLabel?: string;
  className?: string;
  disabled?: boolean;
}) {
  const [armed, setArmed] = useState(false);
  useEffect(() => {
    if (!armed) return;
    const t = setTimeout(() => setArmed(false), 3500);
    return () => clearTimeout(t);
  }, [armed]);
  return (
    <button
      type="button"
      disabled={disabled}
      className={`${className} ${armed ? "border-red-600! bg-red-600! text-white!" : ""}`}
      onClick={() => {
        if (armed) {
          setArmed(false);
          onConfirm();
        } else setArmed(true);
      }}
    >
      {armed ? confirmLabel : children}
    </button>
  );
}

export function Field({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return (
    <label className={`block ${className ?? ""}`}>
      <span className="label">{label}</span>
      {children}
    </label>
  );
}

export function FormError({ message }: { message: string | null }) {
  if (!message) return null;
  return (
    <p role="alert" className="mb-4 rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-sm text-rose-800">
      {message}
    </p>
  );
}
