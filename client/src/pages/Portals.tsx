/*! Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ */
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  ArrowLeft,
  ArrowRight,
  CalendarDays,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock3,
  Download,
  FileText,
  IndianRupee,
  Loader2,
  MessageCircle,
  ShieldCheck,
  Sparkles,
  Users,
  WalletCards,
} from "lucide-react";
import { FormEvent, ReactNode, useMemo, useState } from "react";
import { Calendar } from "../components/Calendar";
import { Credit, Logo } from "../components/Brand";
import "../styles/workspace-base.css";
import "../styles/workspace.css";
import "../styles/portals.css";
import { DemoChat } from "../components/DemoChat";
import { prepareMoneyRequest, completeMoneyRequest } from "../lib/idempotency";

import "../styles/verification-fixes.css";

type AnyRecord = Record<string, any>;
const apiFetch = async <T,>(path: string, options?: RequestInit): Promise<T> => {
  const token = typeof window !== "undefined" ? window.sessionStorage.getItem("mt-token") : null;
  const headers = new Headers(options?.headers);
  if (!headers.has("Content-Type")) headers.set("Content-Type", "application/json");
  if (token && !headers.has("Authorization")) headers.set("Authorization", `Bearer ${token}`);
  const requestIdentity = await prepareMoneyRequest(path, options, headers);
  const response = await fetch(`/api/v1${path}`, { ...options, credentials: "include", headers });
  const body = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(body?.error?.message || body?.message || "The request could not be completed.");
  completeMoneyRequest(requestIdentity);
  return body as T;
};
const first = (...values: unknown[]): any => values.find((value) => value !== undefined && value !== null && value !== "");
const idOf = (item: AnyRecord) => item?.id || item?._id || item?.uuid;
const money = (value: unknown) => `₹${(Number(value || 0) / 100).toLocaleString("en-IN", { maximumFractionDigits: 2 })}`;
const dateLabel = (value: unknown) => { if (!value) return "Date to be confirmed"; const raw = String(value); const date = new Date(/^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T12:00:00` : raw); return Number.isNaN(date.getTime()) ? raw : new Intl.DateTimeFormat("en-IN", { day: "2-digit", month: "long", year: "numeric" }).format(date); };
const title = (value: unknown) => String(value || "—").replace(/[_-]+/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

function Status({ value }: { value: unknown }) { const status = String(value || "pending").toLowerCase(); const tone = status.includes("paid") || status.includes("verified") || status.includes("accept") || status.includes("complete") ? "success" : status.includes("due") || status.includes("pending") || status.includes("request") ? "hold" : "neutral"; return <span className={`ws-status ${tone}`}><span className="ws-status-dot" />{title(status)}</span>; }
function Button({ children, variant = "primary", onClick, disabled, icon, type = "button" }: { children: ReactNode; variant?: "primary" | "secondary" | "ghost"; onClick?: () => void; disabled?: boolean; icon?: ReactNode; type?: "button" | "submit" }) { return <button type={type} className={`ws-button portal-button ${variant}`} onClick={onClick} disabled={disabled}>{icon}{children}</button>; }
function PortalFrame({ children, label }: { children: ReactNode; label: string }) { return <div className="portal-page"><header className="portal-header"><Logo small /><span className="portal-label">{label}</span></header>{children}<footer className="portal-footer"><Credit compact /><span>Information shown is from your venue workspace.</span></footer></div>; }
function PortalCard({ children, className = "" }: { children: ReactNode; className?: string }) { return <section className={`portal-card ${className}`}>{children}</section>; }
function PortalHeading({ eyebrow, heading, body }: { eyebrow: string; heading: string; body?: string }) { return <div className="portal-heading"><span className="ws-eyebrow">{eyebrow}</span><h1>{heading}</h1>{body && <p>{body}</p>}</div>; }

function tokenFromPath() { const match = window.location.pathname.match(/\/p\/([^/]+)/); return match?.[1] || "demo"; }

export function FamilyPortal() {
  const token = tokenFromPath();
  const query = useQuery<AnyRecord>({ queryKey: ["portal", token], queryFn: () => apiFetch(`/portal/${token}`), staleTime: 20_000 });
  if (query.isLoading) return <PortalFrame label="Private family portal"><PortalLoading /></PortalFrame>;
  if (query.error) return <PortalFrame label="Private family portal"><PortalError error={query.error} retry={() => query.refetch()} /></PortalFrame>;
  const data = query.data || {};
  const event = data.event || {};
  return <PortalFrame label="Private family portal"><main className="portal-main"><div className="portal-toran" aria-hidden="true" /> <PortalHeading eyebrow="Your private event portal" heading={String(first(event.name, event.customerName, "Your event"))} body="A clear place for the quote, payment record and documents your venue has shared with you." /><div className="portal-event-strip"><span><CalendarDays size={17} /><b>{dateLabel(first(event.date, event.eventDate))}</b></span><span><Users size={17} /><b>{first(event.guestCount, event.guests, "Guest count pending")} guests</b></span><span><span className="portal-dot" />{first(event.hallName, event.hall?.name, "Hall to be confirmed")}</span></div><div className="portal-grid"><div className="portal-stack"><QuotePortalCard quote={data.quote} token={token} /><PaymentPortalCard payments={data.payments || []} token={token} /><DocumentPortalCard documents={data.documents || []} token={token} /></div><aside className="portal-stack"><PortalTimeline event={event} /><VendorPortalCard vendors={data.vendors || []} /><PortalHelp /></aside></div></main></PortalFrame>;
}

function QuotePortalCard({ quote, token }: { quote?: AnyRecord; token: string }) {
  const [name, setName] = useState("");
  const [signature, setSignature] = useState("");
  const [open, setOpen] = useState(false);
  const client = useQueryClient();
  const mutation = useMutation({ mutationFn: () => apiFetch(`/portal/${token}/accept`, { method: "POST", body: JSON.stringify({ name, signature }) }), onSuccess: () => client.invalidateQueries({ queryKey: ["portal", token] }) });
  const demoTokenMutationUnavailable = quote?.status === "accepted";
  if (!quote) return <PortalCard><div className="portal-card-head"><span><FileText size={17} /><b>Quote</b></span></div><div className="portal-muted">Your venue has not shared a quote yet. It will appear here when ready.</div></PortalCard>;
  const lines = Array.isArray(quote.lines) ? quote.lines : [];
  return <PortalCard><div className="portal-card-head"><span><FileText size={17} /><b>Quote {quote.version ? `v${quote.version}` : ""}</b></span><Status value={first(quote.status, "awaiting response")} /></div><div className="portal-quote-total"><span>Total including taxes</span><strong>{money(first(quote.total, quote.totalPaise, 0))}</strong><small>Valid until {dateLabel(first(quote.validUntil, quote.valid_until))}</small></div>{lines.length > 0 && <div className="portal-lines">{lines.map((line: AnyRecord, index: number) => <div key={idOf(line) || index}><span>{first(line.description, line.name, line.label, "Quoted service")}</span><b>{money(first(line.totalPaise, line.amountPaise, line.total, line.amount, 0))}</b></div>)}</div>}<button className="portal-disclosure" onClick={() => setOpen(!open)}>Review and respond <ChevronDown size={16} className={open ? "rotate" : ""} /></button>{open && <div className="portal-accept"><p>Accepting records your name and signature with the venue. Ask the venue team if anything looks different.</p>{demoTokenMutationUnavailable && <div className="ws-inline-notice"><ShieldCheck size={15} /><span>This quote has already been accepted. Its recorded signature cannot be changed.</span></div>}<label>Your name<input maxLength={180} value={name} onChange={(event) => setName(event.target.value)} placeholder="Type your full name" /></label><label>Signature<input maxLength={180} value={signature} onChange={(event) => setSignature(event.target.value)} placeholder="Type your name as your signature" /></label>{mutation.error && <div className="ws-form-error">{mutation.error instanceof Error ? mutation.error.message : "Could not accept this quote."}</div>}{mutation.isSuccess ? <div className="ws-form-success"><CheckCircle2 size={15} />Quote accepted and sent to the venue.</div> : <Button onClick={() => mutation.mutate()} disabled={demoTokenMutationUnavailable || !name.trim() || !signature.trim() || mutation.isPending} icon={mutation.isPending ? <Loader2 className="spin" size={15} /> : <Check size={15} />}>{demoTokenMutationUnavailable ? "Acceptance recorded" : mutation.isPending ? "Recording…" : "Accept this quote"}</Button>}</div>}</PortalCard>;
}

function PaymentPortalCard({ payments, token }: { payments: AnyRecord[]; token: string }) {
  const [amount, setAmount] = useState("");
  const [reference, setReference] = useState("");
  const client = useQueryClient();
  const mutation = useMutation({ mutationFn: () => apiFetch(`/portal/${token}/payment`, { method: "POST", body: JSON.stringify({ amount: Math.round(Number(amount) * 100), reference }) }), onSuccess: () => { setAmount(""); setReference(""); void client.invalidateQueries({ queryKey: ["portal", token] }); } });
  const demoTokenMutationUnavailable = false;
  return <PortalCard><div className="portal-card-head"><span><WalletCards size={17} /><b>Payment record</b></span><span className="portal-small-label">No money moves through Mantapa</span></div><p className="portal-card-copy">Pay the venue using the details they shared with you, then let them know the amount and reference. This portal only records that note.</p>{payments.length ? <div className="portal-payment-list">{payments.map((payment, index) => <div key={idOf(payment) || index}><span><b>{money(first(payment.amountPaise, payment.amount, 0))}</b><small>{title(first(payment.mode, "Payment recorded"))} · {first(payment.reference, "Reference pending")}</small></span><Status value={getPaymentStatus(payment)} /></div>)}</div> : <div className="portal-muted">No payment records have been added yet.</div>}<details className="portal-simulate"><summary>Record a simulated payment</summary><div className="portal-accept"><p>For demo mode only. Your venue still verifies this against its own bank or UPI statement.</p>{demoTokenMutationUnavailable && <div className="ws-inline-notice"><ShieldCheck size={15} /><span>This quote has already been accepted. Its recorded signature cannot be changed.</span></div>}<label>Amount in rupees<input inputMode="decimal" value={amount} onChange={(event) => setAmount(event.target.value)} placeholder="₹ amount" /></label><label>Reference / UTR<input value={reference} onChange={(event) => setReference(event.target.value)} placeholder="Example: UTR or cheque number" /></label>{mutation.error && <div className="ws-form-error">{mutation.error instanceof Error ? mutation.error.message : "Could not record this payment."}</div>}{mutation.isSuccess && <p className="ws-form-success">Recorded for venue verification. No money was moved.</p>}<Button onClick={() => mutation.mutate()} disabled={demoTokenMutationUnavailable || !Number(amount) || !reference.trim() || mutation.isPending} icon={<IndianRupee size={15} />}>{demoTokenMutationUnavailable ? "Demo link is read-only" : mutation.isPending ? "Recording…" : "Record simulated payment"}</Button></div></details></PortalCard>;
}
function getPaymentStatus(payment: AnyRecord) { return first(payment.status, payment.verified ? "verified" : "to verify", "to verify"); }
function DocumentPortalCard({ documents, token }: { documents: AnyRecord[]; token: string }) {
  const [pending, setPending] = useState<number | null>(null);
  const [error, setError] = useState("");
  async function download(document: AnyRecord) {
    setPending(Number(idOf(document))); setError("");
    try {
      const response = await fetch(`/api/v1/portal/${encodeURIComponent(token)}/documents/${idOf(document)}/pdf`, {credentials:"include"});
      if (!response.ok) { const body = await response.json().catch(()=>({})); throw new Error(body.error?.message || "The venue has not made this PDF available yet."); }
      const url = URL.createObjectURL(await response.blob()); const link = window.document.createElement("a"); link.href=url; link.download=`Mantapa-${document.number || idOf(document)}.pdf`; link.click(); setTimeout(()=>URL.revokeObjectURL(url),1000);
    } catch (failure) { setError(failure instanceof Error ? failure.message : "Could not download this document."); } finally { setPending(null); }
  }
  return <PortalCard><div className="portal-card-head"><span><FileText size={17} /><b>Documents</b></span><span className="portal-small-label">Your copies</span></div>{error && <p role="alert" className="ws-form-error">{error}</p>}{documents.length ? <div className="portal-doc-list">{documents.map((document, index) => <div className="portal-doc-row" key={idOf(document) || index}><span><FileText size={15} /><b>{title(first(document.type, "Document"))}</b><small>{first(document.number, document.documentNumber, "Number pending")}</small></span><Button variant="secondary" disabled={pending!==null} onClick={()=>void download(document)} icon={pending===Number(idOf(document)) ? <Loader2 size={15} className="spin"/> : <Download size={15}/>}>{pending===Number(idOf(document)) ? "Downloading…" : "Download PDF"}</Button></div>)}</div> : <div className="portal-muted">Documents appear after the venue verifies a payment or issues an invoice.</div>}</PortalCard>;
}
function PortalTimeline({ event }: { event: AnyRecord }) { const status = String(first(event.status, "confirmed")); return <PortalCard><div className="portal-card-head"><span><Clock3 size={17} /><b>Event progress</b></span></div><div className="portal-timeline"><div className="done"><span><Check size={13} /></span><b>Conversation started</b><small>Your venue has this event in its workspace.</small></div><div className={status.includes("confirmed") ? "done" : "current"}><span>{status.includes("confirmed") ? <Check size={13} /> : "2"}</span><b>Booking {status.includes("confirmed") ? "confirmed" : "in progress"}</b><small>Quote and advance status stay visible in this portal.</small></div><div><span>3</span><b>Plan the day</b><small>Menu, timings and vendor details can be added together.</small></div></div></PortalCard>; }
function VendorPortalCard({ vendors }: { vendors: AnyRecord[] }) { return <PortalCard><div className="portal-card-head"><span><Sparkles size={17} /><b>Event partners</b></span></div>{vendors.length ? <div className="portal-vendor-list">{vendors.map((vendor, index) => <div key={idOf(vendor) || index}><span><b>{first(vendor.name, vendor.vendorName, "Event partner")}</b><small>{first(vendor.service, vendor.category, "Service requested")}</small></span><Status value={first(vendor.status, "requested")} /></div>)}</div> : <div className="portal-muted">Your venue will share accepted vendor details here.</div>}</PortalCard>; }
function PortalHelp() { return <PortalCard className="portal-help"><MessageCircle size={18} /><b>Need to change something?</b><p>Message your venue team before assuming a date or amount is changed. This portal does not update venue records without a supported action.</p></PortalCard>; }

function PortalLoading() { return <main className="portal-main"><div className="portal-heading"><span className="ws-skeleton-line" /><div className="ws-loading-title" /><span className="ws-skeleton-line short" /></div><div className="portal-loading-grid"><div /><div /><div /></div></main>; }
function PortalError({ error, retry }: { error: unknown; retry: () => void }) { return <main className="portal-main"><div className="portal-error"><AlertIcon /><h1>This private link is unavailable</h1><p>{error instanceof Error ? error.message : "Ask your venue team for a fresh link."}</p><Button variant="secondary" onClick={retry}>Try again</Button></div></main>; }
function AlertIcon() { return <div className="portal-error-icon">!</div>; }

export function VendorPortal() {
  const query = useQuery<AnyRecord>({ queryKey: ["vendor-bootstrap"], queryFn: () => apiFetch("/vendor/bootstrap"), staleTime: 20_000 });
  const data = query.data || {};
  const requests = Array.isArray(data.requests) ? data.requests : Array.isArray(data.eventRequests) ? data.eventRequests : [];
  const upcoming = Array.isArray(data.upcoming) ? data.upcoming : Array.isArray(data.bookings) ? data.bookings : [];
  if (query.isLoading) return <PortalFrame label="Vendor portal"><PortalLoading /></PortalFrame>;
  if (query.error) return <PortalFrame label="Vendor portal"><PortalError error={query.error} retry={() => query.refetch()} /></PortalFrame>;
  return <PortalFrame label="Vendor portal"><main className="portal-main vendor-main"><PortalHeading eyebrow="Vendor portal" heading={String(first(data.vendor?.name, data.name, "Your event desk"))} body="Accept event requests, see run-sheet context and keep the share ledger close to the work." /><div className="portal-vendor-kpis"><div><span>Open requests</span><b>{requests.length}</b></div><div><span>Upcoming events</span><b>{upcoming.length}</b></div><div><span>Ledger</span><b>{money(first(data.ledgerTotal, data.shareTotal, 0))}</b></div></div><div className="portal-grid"><div className="portal-stack"><PortalCard><div className="portal-card-head"><span><ShieldCheck size={17} /><b>Requests to respond to</b></span><span className="portal-small-label">One decision at a time</span></div>{requests.length ? requests.map((request: AnyRecord, index: number) => <VendorRequestRow request={request} key={idOf(request) || index} />) : <div className="portal-muted">There are no pending requests from the venue.</div>}</PortalCard><PortalCard><div className="portal-card-head"><span><CalendarDays size={17} /><b>Upcoming events</b></span></div>{upcoming.length ? upcoming.map((event: AnyRecord, index: number) => <div className="portal-upcoming-row" key={idOf(event) || index}><span><b>{dateLabel(first(event.date, event.eventDate))}</b><small>{first(event.service, event.hallName, "Event service")}</small></span><span><b>{first(event.customerName, event.eventName, "Event")}</b><small>{first(event.runSheet?.arrival, event.arrivalTime, "Run sheet shared by venue")}</small></span><Status value={first(event.status, "upcoming")} /></div>) : <div className="portal-muted">Accepted events will show their arrival and run-sheet context here.</div>}</PortalCard></div><aside className="portal-stack"><PortalCard><div className="portal-card-head"><span><WalletCards size={17} /><b>Share ledger</b></span></div><div className="portal-ledger-total">{money(first(data.ledgerTotal, data.shareTotal, 0))}<small>Allocated to your events</small></div><div className="portal-muted">Payments to vendors happen outside Mantapa. This is a statement, not a checkout.</div></PortalCard><PortalHelp /></aside></div></main></PortalFrame>;
}
function VendorRequestRow({ request }: { request: AnyRecord }) { const client = useQueryClient(); const [status, setStatus] = useState(String(first(request.status, "requested"))); const mutation = useMutation({ mutationFn: (next: "accepted" | "declined") => apiFetch(`/vendor/requests/${idOf(request)}/respond`, { method: "POST", body: JSON.stringify({ status: next }) }), onSuccess: (_, next) => { setStatus(next); void client.invalidateQueries({queryKey:["vendor-bootstrap"]}); } }); return <div className="portal-request-row"><div><b>{first(request.service, request.category, "Event service")}</b><small>{first(request.eventName, request.bookingName, "Event")} · {dateLabel(first(request.date, request.eventDate))}</small><p>{first(request.notes, request.message, "The venue has requested your availability for this service.")}</p></div>{status === "requested" ? <div className="portal-request-actions">{mutation.error && <p role="alert" className="ws-form-error">{mutation.error.message}</p>}<Button variant="secondary" onClick={() => mutation.mutate("declined")} disabled={mutation.isPending}>Decline</Button><Button onClick={() => mutation.mutate("accepted")} disabled={mutation.isPending} icon={mutation.isPending ? <Loader2 className="spin" size={14} /> : <Check size={14} />}>Accept</Button></div> : <Status value={status} />}</div>; }

export function VenuePublicPage() {
  const slug = window.location.pathname.split("/").filter(Boolean).pop() || "demo";
  const [sent, setSent] = useState(false);
  const [form, setForm] = useState({ name: "", phone: "", eventType: "Wedding", date: "", guestCount: "" });
  const enquiry = useMutation({ mutationFn: () => apiFetch(`/public/venues/${encodeURIComponent(slug)}/enquiries`, { method: "POST", body: JSON.stringify({ ...form, guestCount: Number(form.guestCount), consent: true }) }), onSuccess: () => setSent(true) });
  const query = useQuery<AnyRecord>({ queryKey: ["public-demo", slug], queryFn: () => apiFetch(`/public/venues/${encodeURIComponent(slug)}`), staleTime: 30_000 });
  if (query.isLoading) return <PortalFrame label="Venue page"><PortalLoading /></PortalFrame>;
  if (query.error) return <PortalFrame label="Venue page"><PortalError error={query.error} retry={() => query.refetch()} /></PortalFrame>;
  const data = query.data || {};
  const venue = data.venue || {};
  return <div className="public-page"><header className="public-header"><Logo small /><a href="/login" className="public-staff-link">Staff sign in <ArrowRight size={15} /></a></header><main><section className="public-hero"><div className="public-hero-copy"><span className="ws-eyebrow">{first(venue.city, "Your city")} · Private availability</span><h1>{String(first(venue.name, "Your venue"))}</h1><p>See the halls, choose a date and start a conversation with the venue team. Availability is shown from the live calendar.</p><a href="#enquiry" className="ws-button primary">Ask about a date <ArrowRight size={16} /></a></div><div className="public-hero-note"><div className="portal-toran" /><Calendar occupancies={data.occupancies || data.calendar || []} halls={data.halls || []} slots={data.slots || []} compact /><small>Free dates are outlined. Holds and bookings are never promised by the public page.</small></div></section><section className="public-content"><div className="public-section-head"><div><span className="ws-eyebrow">The spaces</span><h2>Choose the room for your day</h2></div><p>{(data.halls || []).length ? "Capacity and hall details come from the venue workspace." : "Hall details will be added by the venue team."}</p></div><div className="public-halls">{(data.halls || []).map((hall: AnyRecord, index: number) => <article className="public-hall" key={idOf(hall) || index}><div className="public-hall-art">{index === 0 ? <img src="/manus-storage/public/async-images/aEkRBT4G2oDgzY18PeNWJu/image-1.webp" alt="Illustrative fictional convention hall, not a photograph" width="1536" height="1024" loading="lazy" /> : <span><CalendarDays size={36} aria-hidden="true" /></span>}</div><div><h3>{first(hall.name, hall.title, "Hall")}</h3><p>{first(hall.description, "A bookable space configured by the venue team.")}</p><span><Users size={14} />{first(hall.seatedCapacity, hall.seated_capacity, hall.seated, hall.capacity, "Capacity available on request")} seated</span></div></article>)}</div><section className="public-chat" aria-labelledby="public-chat-title"><div><span className="ws-eyebrow">Ask the live calendar</span><h2 id="public-chat-title">Start with your date.</h2><p>This simulated chat checks this venue’s calendar. It does not send a real WhatsApp message or promise a booking.</p></div><DemoChat slug={slug} venueName={String(first(venue.name, "Venue"))} /></section><section className="public-enquiry" id="enquiry"><div><span className="ws-eyebrow">Start with a date</span><h2>Tell the venue team what you are planning.</h2><p>Only the first details are needed. The team can answer availability, shape a quote and pencil a hold after speaking with you.</p><div className="public-reassurance"><ShieldCheck size={17} /><span>Your phone is used for this enquiry, not marketing.</span></div></div>{sent ? <div className="public-success"><CheckCircle2 size={28} /><h3>Your enquiry is with the venue.</h3><p>A member of the team will check the date and contact you. Sending this enquiry does not hold or confirm a date.</p></div> : <form onSubmit={(e) => { e.preventDefault(); enquiry.mutate(); }} className="portal-accept"><label>Your name<input required maxLength={120} value={form.name} onChange={e=>setForm({...form,name:e.target.value})} /></label><label>Phone number<input required inputMode="tel" pattern="[+0-9 ()-]{10,16}" value={form.phone} onChange={e=>setForm({...form,phone:e.target.value})} /></label><label>Preferred date<input required type="date" value={form.date} onChange={e=>setForm({...form,date:e.target.value})} /></label><label>Expected guests<input required type="number" min="1" max="5000" value={form.guestCount} onChange={e=>setForm({...form,guestCount:e.target.value})} /></label><label>Event type<select value={form.eventType} onChange={e=>setForm({...form,eventType:e.target.value})}><option>Wedding</option><option>Reception</option><option>Engagement</option><option>Conference</option><option>Family celebration</option></select></label><label><input type="checkbox" required /> I agree to the venue contacting me about this enquiry.</label>{enquiry.error && <p className="ws-form-error">{enquiry.error.message}</p>}<Button type="submit" disabled={enquiry.isPending}>{enquiry.isPending ? "Sending enquiry…" : "Send enquiry to venue"}</Button></form>}</section></section></main><footer className="public-footer"><Credit compact /><span>Availability and enquiry details come from this venue workspace.</span></footer></div>;
}

export default FamilyPortal;
