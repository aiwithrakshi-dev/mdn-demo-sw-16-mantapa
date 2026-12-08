/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useEffect } from "react";
export function useWorkspaceDialogs() {
  useEffect(() => {
    let dialog: HTMLElement | null = null;
    let returnFocus: HTMLElement | null = null;
    const focusable = () =>
      Array.from(
        dialog?.querySelectorAll<HTMLElement>(
          'a[href],button:not([disabled]),input:not([disabled]),select:not([disabled]),textarea:not([disabled]),[tabindex="0"]'
        ) ?? []
      ).filter(node => node.getClientRects().length > 0);
    const check = () => {
      const next = document.querySelector<HTMLElement>(
        '[role="dialog"][aria-modal="true"]'
      );
      if (next === dialog) return;
      if (dialog && !next) returnFocus?.focus();
      if (next) {
        returnFocus =
          document.activeElement instanceof HTMLElement
            ? document.activeElement
            : null;
        dialog = next;
        const target = focusable()[0];
        target?.focus();
      } else dialog = null;
    };
    const keydown = (event: KeyboardEvent) => {
      if (!dialog) return;
      if (event.key === "Escape") {
        const close = dialog.querySelector<HTMLButtonElement>(
          '.ws-close,button[aria-label="Close navigation"]'
        );
        if (close) {
          event.preventDefault();
          close.click();
        }
      }
      if (event.key !== "Tab") return;
      const items = focusable();
      const first = items[0];
      const last = items.at(-1);
      if (!first) {
        event.preventDefault();
        return;
      }
      if (
        event.shiftKey &&
        (document.activeElement === first ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        last?.focus();
      } else if (
        !event.shiftKey &&
        (document.activeElement === last ||
          !dialog.contains(document.activeElement))
      ) {
        event.preventDefault();
        first.focus();
      }
    };
    const observer = new MutationObserver(check);
    observer.observe(document.body, {
      childList: true,
      subtree: true,
      attributes: true,
      attributeFilter: ["role", "aria-modal"],
    });
    document.addEventListener("keydown", keydown);
    check();
    return () => {
      observer.disconnect();
      document.removeEventListener("keydown", keydown);
    };
  }, []);
}
