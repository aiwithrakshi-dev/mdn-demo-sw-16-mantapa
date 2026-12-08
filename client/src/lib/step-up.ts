/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
export type StepUpRequest = { action: string; resolve: (token: string) => void; reject: (error: Error) => void };
export function stepUpActionFor(path: string): string | null {
  if (/^\/payments\/\d+\/verify$/.test(path)) return "payments.verify";
  if (/^\/quotes\/\d+\/approve$/.test(path)) return "quotes.approve";
  if (/^\/holds\/\d+\/extend$/.test(path)) return "holds.override";
  if (/\/reverse$/.test(path)) return "payments.reverse";
  if (/\/cancel$/.test(path)) return "documents.cancel";
  if (/\/approve$/.test(path) && path.includes("refund")) return "refunds.approve";
  if (path.includes("export")) return "documents.export";
  if (path === "/documents/issue" || /\/settle$/.test(path)) return "documents.issue";
  return null;
}
export function requestStaffStepUp(action: string): Promise<string> {
  return new Promise((resolve, reject) => {
    window.dispatchEvent(new CustomEvent<StepUpRequest>("mantapa:step-up", { detail: { action, resolve, reject } }));
  });
}
