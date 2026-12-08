/*!
 * Mantapa platform console · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */

import { clearOfflineSession } from "../lib/pwa";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  Activity,
  AlertCircle,
  Building2,
  CheckCircle2,
  ChevronRight,
  CircleDollarSign,
  Database,
  Gauge,
  LogOut,
  Menu,
  RefreshCw,
  Server,
  ShieldCheck,
  Sparkles,
  Users,
  X,
} from "lucide-react";
import { FormEvent, ReactNode, useMemo, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { Credit, Logo } from "../components/Brand";
import { api } from "../lib/api";
import "../styles/admin.css";

type Quotas = { halls: number; activeBookings: number; monthlyEnquiries: number; teamMembers: number };
type Usage = Quotas & { activeHolds: number };
type Plan = { key: string; label: string; noBilling: boolean; quotas: Quotas; venueCount?: number; updatedAt?: string };
type Venue = { id: number; name: string; slug: string; city: string; stateCode: string; createdAt: string | null; updatedAt: string | null; plan: Plan; usage: Usage };
type Job = { id: number; type: string; status: string; venueName: string | null; startedAt: string | null; finishedAt: string | null; hasError: boolean };
type AdminBootstrap = {
  generatedAt: string;
  venues: Venue[];
  plans: Plan[];
  watermark: { label: string; sublabel: string; credit: string; contact: string; enforced: boolean; editable: boolean; reason: string };
  jobs: Job[];
  systemHealth: { application: { name: string; environment: string; demoMode: boolean }; database: { status: string }; queue: { status: string; counts: Record<string, number>; lastRunAt: string | null }; schema: { platformPlanMetadata: string } };
};

type NavItem = { label: string; path: string; icon: typeof Gauge };
const navItems: NavItem[] = [
  { label: "Overview", path: "/admin", icon: Gauge },
  { label: "Venues", path: "/admin/venues", icon: Building2 },
  { label: "Plans", path: "/admin/plans", icon: CircleDollarSign },
  { label: "Watermark", path: "/admin/watermark", icon: Sparkles },
  { label: "System", path: "/admin/system", icon: Server },
];
const quotaLabels: Array<[keyof Quotas, string]> = [
  ["halls", "Active halls"],
  ["activeBookings", "Active bookings"],
  ["monthlyEnquiries", "Monthly enquiries"],
  ["teamMembers", "Team members"],
];

const numberLabel = (value: number) => new Intl.NumberFormat("en-IN").format(value);
const dateLabel = (value: string | null) => value ? new Intl.DateTimeFormat("en-IN", { dateStyle: "medium", timeStyle: "short" }).format(new Date(value)) : "Not recorded";
const title = (value: string) => value.replaceAll("_", " ").replace(/\b\w/g, letter => letter.toUpperCase());
const clearClientSession = async () => {
  if (typeof window === "undefined") return;
  window.sessionStorage.removeItem("mt-token");
  await clearOfflineSession();
};

function AdminError({ error, onRetry }: { error: unknown; onRetry: () => void }) {
  const message = error instanceof Error ? error.message : "The platform metadata could not be loaded.";
  return <section className="admin-state admin-error" role="alert"><AlertCircle size={20} /><div><h2>Platform data is unavailable</h2><p>{message}</p><button className="admin-button secondary" onClick={onRetry}><RefreshCw size={16} /> Try again</button></div></section>;
}
function AdminLoading() {
  return <section className="admin-state" aria-live="polite"><RefreshCw className="admin-spin" size={22} /><div><h2>Opening platform register</h2><p>Reading venue, quota and system metadata.</p></div></section>;
}
function StatusBadge({ value }: { value: string }) {
  const lower = value.toLowerCase();
  const tone = lower === "healthy" || lower === "succeeded" ? "good" : lower === "attention" || lower === "running" || lower === "queued" ? "warn" : lower === "unavailable" || lower === "failed" ? "bad" : "neutral";
  return <span className={`admin-status ${tone}`}><span aria-hidden="true" />{title(value)}</span>;
}
function Metric({ label, value, detail, icon }: { label: string; value: string; detail: string; icon: ReactNode }) {
  return <article className="admin-metric"><div className="admin-metric-head"><span>{label}</span><span className="admin-metric-icon">{icon}</span></div><strong>{value}</strong><small>{detail}</small></article>;
}
function Card({ children, className = "" }: { children: ReactNode; className?: string }) {
  return <section className={`admin-card ${className}`}>{children}</section>;
}
function SectionHeading({ eyebrow, heading, body, action }: { eyebrow: string; heading: string; body: string; action?: ReactNode }) {
  return <div className="admin-section-heading"><div><span className="admin-eyebrow">{eyebrow}</span><h2>{heading}</h2><p>{body}</p></div>{action}</div>;
}

function QuotaEditor({ venue, onSaved }: { venue: Venue; onSaved: () => void }) {
  const [open, setOpen] = useState(false);
  const [values, setValues] = useState<Quotas>(venue.plan.quotas);
  const mutation = useMutation({
    mutationFn: (quotas: Quotas) => api<{ plan: Plan }>(`/admin/venues/${venue.id}/plan`, { method: "PATCH", body: JSON.stringify({ plan: "demo", quotas }) }),
    onSuccess: () => { setOpen(false); onSaved(); },
  });
  const submit = (event: FormEvent) => { event.preventDefault(); mutation.mutate(values); };
  return <div className="admin-quota-editor">
    <button className="admin-button quiet" aria-expanded={open} onClick={() => setOpen(value => !value)}>{open ? "Close quota editor" : "Edit demo quotas"}<ChevronRight size={16} className={open ? "admin-chevron-open" : ""} /></button>
    {open && <form className="admin-quota-form" onSubmit={submit} aria-label={`Edit quotas for ${venue.name}`}>
      {quotaLabels.map(([key, label]) => <label key={key}><span>{label}</span><input type="number" min="0" max="1000000" required value={values[key]} onChange={event => setValues(current => ({ ...current, [key]: Number(event.target.value) }))} /></label>)}
      {mutation.isError && <p className="admin-form-error" role="alert">{mutation.error instanceof Error ? mutation.error.message : "The quota could not be saved."}</p>}
      <div className="admin-form-actions"><button type="button" className="admin-button secondary" onClick={() => setOpen(false)}>Cancel</button><button type="submit" className="admin-button primary" disabled={mutation.isPending}>{mutation.isPending ? "Saving…" : "Save demo quotas"}</button></div>
    </form>}
  </div>;
}

function VenueTable({ data, onSaved }: { data: AdminBootstrap; onSaved: () => void }) {
  return <Card className="admin-table-card"><div className="admin-table-scroll"><table className="admin-table"><caption className="sr-only">Venue plan and quota usage</caption><thead><tr><th>Venue</th><th>Plan</th><th>Quota use</th><th>Holds</th><th>Action</th></tr></thead><tbody>{data.venues.map(venue => <tr key={venue.id}><td><strong>{venue.name}</strong><small>{venue.city} · {venue.stateCode} · {venue.slug}</small></td><td><StatusBadge value={venue.plan.label} /><small>No billing</small></td><td><div className="admin-usage-list">{quotaLabels.map(([key, label]) => <span key={key}><b>{label}</b><span>{numberLabel(venue.usage[key])} / {numberLabel(venue.plan.quotas[key])}</span></span>)}</div></td><td>{numberLabel(venue.usage.activeHolds)}</td><td><QuotaEditor venue={venue} onSaved={onSaved} /></td></tr>)}</tbody></table></div>{!data.venues.length && <div className="admin-empty"><Building2 size={20} /><p>No venues are present in the platform database.</p></div>}</Card>;
}

function Overview({ data }: { data: AdminBootstrap }) {
  const activeHolds = data.venues.reduce((total, venue) => total + venue.usage.activeHolds, 0);
  const activeBookings = data.venues.reduce((total, venue) => total + venue.usage.activeBookings, 0);
  const teamMembers = data.venues.reduce((total, venue) => total + venue.usage.teamMembers, 0);
  return <><div className="admin-metric-grid"><Metric label="Venues" value={numberLabel(data.venues.length)} detail="Tenants in the Mantapa database" icon={<Building2 size={18} />} /><Metric label="Active bookings" value={numberLabel(activeBookings)} detail="Aggregate confirmed occupancy" icon={<CheckCircle2 size={18} />} /><Metric label="Active holds" value={numberLabel(activeHolds)} detail="Pencilled slots across venues" icon={<Activity size={18} />} /><Metric label="Team members" value={numberLabel(teamMembers)} detail="Venue memberships, not identities" icon={<Users size={18} />} /></div><div className="admin-content-grid"><Card><SectionHeading eyebrow="Venue fleet" heading="Quota posture" body="A compact view of current usage against the demo limits." /><div className="admin-mini-list">{data.venues.slice(0, 6).map(venue => <Link className="admin-mini-row" to="/admin/venues" key={venue.id}><span className="admin-mini-mark"><Building2 size={16} /></span><span><strong>{venue.name}</strong><small>{venue.city} · {numberLabel(venue.usage.activeHolds)} active holds</small></span><ChevronRight size={16} /></Link>)}{!data.venues.length && <div className="admin-empty">No venue metadata is available.</div>}</div></Card><Card><SectionHeading eyebrow="Queue" heading="System signal" body="Operational state from the database-backed job queue." action={<Link className="admin-text-link" to="/admin/system">Open system <ChevronRight size={15} /></Link>} /><div className="admin-health-summary"><div><span>Database</span><StatusBadge value={data.systemHealth.database.status} /></div><div><span>Queue</span><StatusBadge value={data.systemHealth.queue.status} /></div><div><span>Plan metadata</span><StatusBadge value={data.systemHealth.schema.platformPlanMetadata} /></div></div></Card></div></>;
}
function Venues({ data, onSaved }: { data: AdminBootstrap; onSaved: () => void }) {
  return <><SectionHeading eyebrow="Tenant register" heading="Venues" body="Aggregate workspace metadata only. Family names, event details and financial records stay in the venue workspace." /><VenueTable data={data} onSaved={onSaved} /></>;
}
function Plans({ data }: { data: AdminBootstrap }) {
  return <><SectionHeading eyebrow="Quota policy" heading="Plans" body="All current venues use the demo plan. There is no billing, checkout, payment gateway or subscription state here." /><div className="admin-plan-grid">{data.plans.map(plan => <Card className="admin-plan-card" key={plan.key}><div className="admin-plan-top"><div><span className="admin-plan-mark"><Gauge size={18} /></span><h3>{plan.label}</h3></div><StatusBadge value="No billing" /></div><p>Applied to {numberLabel(plan.venueCount ?? 0)} venue{plan.venueCount === 1 ? "" : "s"}. Limits are stored in venue plan metadata.</p><div className="admin-limit-list">{quotaLabels.map(([key, label]) => <div key={key}><span>{label}</span><strong>{numberLabel(plan.quotas[key])}</strong></div>)}</div></Card>)}{!data.plans.length && <Card><div className="admin-empty">No persisted plan metadata is available.</div></Card>}</div></>;
}
function Watermark({ data }: { data: AdminBootstrap }) {
  return <><SectionHeading eyebrow="Brand governance" heading="Watermark" body="The shared credit is visible and enforced across Mantapa-owned surfaces." /><div className="admin-watermark-layout"><Card className="admin-watermark-preview"><div className="admin-watermark-badge"><b>{data.watermark.label}</b><small>{data.watermark.sublabel}</small></div><p>Preview of the enforced badge label used by Mantapa-owned presentation surfaces.</p></Card><Card><div className="admin-detail-list"><div><span>State</span><StatusBadge value={data.watermark.enforced ? "Enforced" : "Unavailable"} /></div><div><span>Editing</span><strong>{data.watermark.editable ? "Available" : "Read-only"}</strong></div><div><span>Shared credit</span><strong>{data.watermark.credit}</strong></div><div><span>Contact</span><strong>{data.watermark.contact}</strong></div></div><div className="admin-notice"><ShieldCheck size={18} /><p>{data.watermark.reason} No disable or cosmetic toggle is offered.</p></div></Card></div></>;
}
function System({ data }: { data: AdminBootstrap }) {
  const queueEntries = Object.entries(data.systemHealth.queue.counts);
  return <><SectionHeading eyebrow="Operations" heading="System" body="Safe operational metadata for the platform queue and managed database. Secrets and payloads are intentionally omitted." /><div className="admin-system-grid"><Card><div className="admin-health-card-head"><div><Database size={18} /><h3>Database</h3></div><StatusBadge value={data.systemHealth.database.status} /></div><p>Connectivity check: read-only metadata query.</p></Card><Card><div className="admin-health-card-head"><div><Server size={18} /><h3>Job queue</h3></div><StatusBadge value={data.systemHealth.queue.status} /></div><p>Last observed run: {dateLabel(data.systemHealth.queue.lastRunAt)}</p><div className="admin-queue-counts">{queueEntries.length ? queueEntries.map(([status, count]) => <span key={status}><b>{numberLabel(count)}</b>{title(status)}</span>) : <span>No queue rows reported</span>}</div></Card><Card><div className="admin-health-card-head"><div><ShieldCheck size={18} /><h3>Application</h3></div><StatusBadge value={data.systemHealth.application.environment} /></div><p>{data.systemHealth.application.demoMode ? "Demo mode is enabled. No billing is collected." : "Demo mode is disabled."}</p></Card></div><Card className="admin-table-card admin-jobs-card"><div className="admin-card-heading"><div><span className="admin-eyebrow">Recent runs</span><h3>Queue activity</h3></div><small>Metadata only</small></div><div className="admin-table-scroll"><table className="admin-table"><caption className="sr-only">Recent job runs</caption><thead><tr><th>Job</th><th>Status</th><th>Venue scope</th><th>Started</th><th>Result</th></tr></thead><tbody>{data.jobs.map(job => <tr key={job.id}><td><strong>{title(job.type)}</strong><small>Run {job.id}</small></td><td><StatusBadge value={job.status} /></td><td>{job.venueName ?? "Platform-wide"}</td><td>{dateLabel(job.startedAt)}</td><td>{job.hasError ? <StatusBadge value="Attention" /> : <StatusBadge value="Healthy" />}</td></tr>)}</tbody></table></div>{!data.jobs.length && <div className="admin-empty"><Server size={20} /><p>No job runs have been recorded.</p></div>}</Card></>;
}

function AdminShell({ children, data, onRefresh }: { children: ReactNode; data: AdminBootstrap; onRefresh: () => void }) {
  const location = useLocation();
  const navigate = useNavigate();
  const queryClient = useQueryClient();
  const [navOpen, setNavOpen] = useState(false);
  const logout = async () => { try { await api("/auth/logout", { method: "POST" }); } finally { await clearClientSession(); queryClient.clear(); navigate("/login", { replace: true }); } };
  return <div className="admin-shell"><button className={`admin-scrim ${navOpen ? "is-visible" : ""}`} aria-label="Close platform navigation" onClick={() => setNavOpen(false)} /><aside className={`admin-sidebar ${navOpen ? "is-open" : ""}`}><div className="admin-sidebar-head"><Logo small /><button className="admin-icon-button admin-close-nav" aria-label="Close platform navigation" onClick={() => setNavOpen(false)}><X size={19} /></button></div><div className="admin-context"><span className="admin-context-dot" />Platform admin<span className="admin-context-note">All venues · aggregate view</span></div><nav className="admin-nav" aria-label="Platform navigation">{navItems.map(item => { const active = item.path === "/admin" ? location.pathname === "/admin" : location.pathname.startsWith(item.path); const Icon = item.icon; return <Link key={item.path} to={item.path} className={active ? "active" : ""} onClick={() => setNavOpen(false)}><Icon size={17} /><span>{item.label}</span>{active && <span className="admin-nav-current">Current</span>}</Link>; })}</nav><div className="admin-sidebar-bottom"><div className="admin-readonly-note"><ShieldCheck size={16} /><span><strong>Restricted surface</strong><small>Admin role only. No venue records are edited here.</small></span></div><button className="admin-logout" onClick={() => void logout()}><LogOut size={16} />Log out</button><Credit /></div></aside><main className="admin-main"><header className="admin-topbar"><button className="admin-icon-button admin-menu-button" aria-label="Open platform navigation" onClick={() => setNavOpen(true)}><Menu size={20} /></button><div><span className="admin-topbar-label">Mantapa platform</span><span className="admin-topbar-meta">Updated {dateLabel(data.generatedAt)}</span></div><button className="admin-button secondary" onClick={onRefresh}><RefreshCw size={16} /> Refresh</button></header><div className="admin-content"><header className="admin-page-header"><div><span className="admin-eyebrow">Platform operations</span><h1>{navItems.find(item => item.path === (location.pathname === "/admin" ? "/admin" : navItems.find(candidate => location.pathname.startsWith(candidate.path))?.path))?.label ?? "Overview"}</h1><p>Keep venue workspaces healthy without opening their family or event records.</p></div><span className="admin-role-badge"><ShieldCheck size={15} /> Platform admin</span></header>{children}</div><footer className="admin-footer"><Credit /><span>Aggregate metadata only · Demo plan, no billing</span></footer></main></div>;
}

export default function Admin() {
  const location = useLocation();
  const queryClient = useQueryClient();
  const query = useQuery({ queryKey: ["platform-admin-bootstrap"], queryFn: () => api<AdminBootstrap>("/admin/bootstrap") });
  const refresh = () => { void queryClient.invalidateQueries({ queryKey: ["platform-admin-bootstrap"] }); };
  const content = useMemo(() => {
    if (!query.data) return null;
    if (location.pathname.startsWith("/admin/venues")) return <Venues data={query.data} onSaved={refresh} />;
    if (location.pathname.startsWith("/admin/plans")) return <Plans data={query.data} />;
    if (location.pathname.startsWith("/admin/watermark")) return <Watermark data={query.data} />;
    if (location.pathname.startsWith("/admin/system")) return <System data={query.data} />;
    return <Overview data={query.data} />;
  }, [location.pathname, query.data]);
  if (query.isLoading) return <div className="admin-page-state"><AdminLoading /></div>;
  if (query.isError || !query.data) return <div className="admin-page-state"><AdminError error={query.error} onRetry={refresh} /></div>;
  return <AdminShell data={query.data} onRefresh={refresh}>{content}</AdminShell>;
}
