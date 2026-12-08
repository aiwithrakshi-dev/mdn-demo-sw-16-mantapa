/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { useEffect, useState } from "react";

export type CalendarReadSnapshot = {
  from: string;
  to: string;
  complete?: boolean;
  knownDates?: string[];
  halls?: Record<string, any>[];
  slots?: Record<string, any>[];
  occupancies?: Record<string, any>[];
  muhurthamDays?: Record<string, any>[];
};

type CalendarReadState =
  | { status: "disabled" | "idle"; data: null; error: null }
  | { status: "loading"; data: null; error: null }
  | { status: "ready"; data: CalendarReadSnapshot; error: null }
  | { status: "error"; data: null; error: Error };

export type CalendarReadOptions = {
  from: string;
  to: string;
  endpoint?: string | false;
};

/**
 * Read a complete visible date range. It never treats a failed or partial read as
 * availability; callers must use `status === "ready" && data.complete` before
 * rendering a Free state.
 */
export function useCalendarRead({ from, to, endpoint = false }: CalendarReadOptions): CalendarReadState {
  const [state, setState] = useState<CalendarReadState>(() =>
    endpoint ? { status: "idle", data: null, error: null } : { status: "disabled", data: null, error: null },
  );

  useEffect(() => {
    if (!endpoint) {
      setState({ status: "disabled", data: null, error: null });
      return;
    }
    const controller = new AbortController();
    setState({ status: "loading", data: null, error: null });
    const token = typeof window !== "undefined" ? window.sessionStorage.getItem("mt-token") : null;
    const headers = new Headers({ Accept: "application/json" });
    if (token) headers.set("Authorization", `Bearer ${token}`);
    const url = `${endpoint}${endpoint.includes("?") ? "&" : "?"}from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}`;
    fetch(url, { credentials: "include", headers, signal: controller.signal })
      .then(async (response) => {
        const body = await response.json().catch(() => ({}));
        if (!response.ok) throw new Error(body?.error?.message || "Calendar availability could not be loaded.");
        if (!body || body.complete !== true || !Array.isArray(body.knownDates)) throw new Error("Calendar availability response is incomplete.");
        return body as CalendarReadSnapshot;
      })
      .then((data) => {
        if (!controller.signal.aborted) setState({ status: "ready", data, error: null });
      })
      .catch((error: unknown) => {
        if (controller.signal.aborted) return;
        setState({ status: "error", data: null, error: error instanceof Error ? error : new Error("Calendar availability could not be loaded.") });
      });
    return () => controller.abort();
  }, [endpoint, from, to]);

  return state;
}
