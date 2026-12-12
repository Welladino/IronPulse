/* Toasts. Styles: ./Toast.css, loaded through src/styles/ui.css. */
import React, { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AlertCircle, CheckCircle2, Info, X } from "lucide-react";
import { cx } from "../utils";

export type ToastTone = "success" | "info" | "error";
export type ToastInput = { title: string; body?: string; tone?: ToastTone; action?: { label: string; onClick: () => void }; duration?: number };
type ToastItem = ToastInput & { id: number; leaving?: boolean };

const ToastContext = createContext<(t: ToastInput) => void>(() => {});

/** Show a short message at the bottom of the screen from anywhere: `const toast = useToast(); toast({ title: "Saved" })`. */
export function useToast() {
  return useContext(ToastContext);
}

const ICON = { success: CheckCircle2, info: Info, error: AlertCircle };

export function ToastProvider({ children }: { children: React.ReactNode }) {
  const [items, setItems] = useState<ToastItem[]>([]);
  const nextId = useRef(1);
  const dismiss = useCallback((id: number) => {
    setItems((list) => list.map((t) => (t.id === id ? { ...t, leaving: true } : t)));
    window.setTimeout(() => setItems((list) => list.filter((t) => t.id !== id)), 260);
  }, []);
  const show = useCallback((t: ToastInput) => {
    const id = nextId.current++;
    setItems((list) => [...list.slice(-2), { ...t, id }]);
    window.setTimeout(() => dismiss(id), t.duration ?? (t.action ? 6000 : 3500));
  }, [dismiss]);
  const value = useMemo(() => show, [show]);
  return (
    <ToastContext.Provider value={value}>
      {children}
      {createPortal(
        <div className="ip-toasts" role="status" aria-live="polite">
          {items.map((t) => {
            const Icon = ICON[t.tone ?? "success"];
            return (
              <div key={t.id} className={cx("ip-toast", `ip-toast-${t.tone ?? "success"}`, t.leaving && "is-leaving")}>
                <Icon className="ip-toast-icon" aria-hidden />
                <div className="ip-toast-text"><b>{t.title}</b>{t.body && <span>{t.body}</span>}</div>
                {t.action && (
                  <button type="button" className="ip-toast-action" onClick={() => { t.action?.onClick(); dismiss(t.id); }}>{t.action.label}</button>
                )}
                <button type="button" className="ip-toast-x" aria-label="Dismiss" onClick={() => dismiss(t.id)}><X aria-hidden /></button>
              </div>
            );
          })}
        </div>,
        document.body,
      )}
    </ToastContext.Provider>
  );
}
