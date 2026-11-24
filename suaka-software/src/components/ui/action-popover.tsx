"use client";

import { useEffect, useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { createPortal } from "react-dom";

export function ActionPopover({ open, anchorRef, onClose, children }: {
  open: boolean;
  anchorRef: RefObject<HTMLDivElement | null>;
  onClose: () => void;
  children: ReactNode;
}) {
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<{ top: number; left: number } | null>(null);

  useLayoutEffect(() => {
    if (!open) { setPosition(null); return; }
    const anchor = anchorRef.current?.getBoundingClientRect();
    const menu = menuRef.current?.getBoundingClientRect();
    if (!anchor || !menu) return;
    const below = anchor.bottom + 6;
    const top = below + menu.height <= window.innerHeight - 8 ? below : anchor.top - menu.height - 6;
    setPosition({
      top: Math.max(8, Math.min(top, window.innerHeight - menu.height - 8)),
      left: Math.max(8, Math.min(anchor.right - menu.width, window.innerWidth - menu.width - 8)),
    });
  }, [open, anchorRef]);

  useEffect(() => {
    if (open && position) menuRef.current?.querySelector<HTMLElement>("a, button")?.focus();
  }, [open, position]);

  useEffect(() => {
    if (!open) return;
    const outside = (event: MouseEvent) => {
      const target = event.target as Node;
      if (!anchorRef.current?.contains(target) && !menuRef.current?.contains(target)) onClose();
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        anchorRef.current?.querySelector("button")?.focus();
      }
    };
    const scroll = (event: Event) => {
      if (!(event.target instanceof Node) || !menuRef.current?.contains(event.target)) onClose();
    };
    document.addEventListener("mousedown", outside);
    document.addEventListener("keydown", escape);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", onClose);
    return () => {
      document.removeEventListener("mousedown", outside);
      document.removeEventListener("keydown", escape);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", onClose);
    };
  }, [open, anchorRef, onClose]);

  if (!open) return null;
  return createPortal(
    <div ref={menuRef} aria-label="Menu aksi" style={{ top: position?.top ?? 0, left: position?.left ?? 0, visibility: position ? "visible" : "hidden" }}
      className="fixed z-50 max-h-[calc(100dvh-16px)] w-40 max-w-[calc(100vw-16px)] overflow-auto rounded-lg border border-suaka-border bg-suaka-surface p-1 text-left shadow-[0_12px_24px_rgba(29,41,57,0.12)]">
      {children}
    </div>,
    document.body,
  );
}
