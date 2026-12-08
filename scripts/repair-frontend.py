#!/usr/bin/env python3
# Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
from pathlib import Path
root = Path(__file__).resolve().parents[1]
p = root / 'client/src/pages/Portals.tsx'
s = p.read_text()
s = s.replace('first(hall.seated, hall.capacity, "Capacity available on request")', 'first(hall.seatedCapacity, hall.seated_capacity, hall.seated, hall.capacity, "Capacity available on request")')
s = s.replace('<section className="public-enquiry" id="enquiry">', '<section className="public-chat" aria-labelledby="public-chat-title"><div><span className="ws-eyebrow">Ask the live calendar</span><h2 id="public-chat-title">Start with your date.</h2><p>This simulated chat checks this venue’s calendar. It does not send a real WhatsApp message or promise a booking.</p></div><DemoChat slug={slug} venueName={String(first(venue.name, "Venue"))} /></section><section className="public-enquiry" id="enquiry">')
s = s.replace('<div className="public-hall-art"><span><CalendarDays size={36} aria-hidden="true" /></span></div>', '<div className="public-hall-art">{index === 0 ? <img src="/manus-storage/public/async-images/aEkRBT4G2oDgzY18PeNWJu/image-1.webp" alt="Illustrative fictional convention hall, not a photograph" width="1536" height="1024" loading="lazy" /> : <span><CalendarDays size={36} aria-hidden="true" /></span>}</div>')
p.write_text(s)
p = root / 'client/src/pages/Workspace.tsx'
s = p.read_text().replace('import { Credit } from "../components/Brand";', 'import { Credit } from "../components/Brand";\nimport { CREDIT } from "../../../shared/credits";')
s = s.replace('<ReportsView data={data} onMenu={onMenu} />', '<ReportsView data={data} onMenu={onMenu} role={role} />')
s = s.replace('if (pathname === "/app/documents")', 'if (pathname === "/app/quotes") return <QuoteRegister data={data} onMenu={onMenu} role={role} />;\n  if (pathname === "/app/documents")')
s = s.replace('className={view === item ? "active" : ""} onClick={() => setView(item)}', 'role="tab" aria-selected={view === item} className={view === item ? "active" : ""} onClick={() => setView(item)}')
s = s.replace('const days = Array.from({ length: 7 }, (_, index) => new Date(month.getFullYear(), month.getMonth(), index + 1));', 'const start = new Date(month); start.setDate(start.getDate() - ((start.getDay() + 6) % 7));\n  const days = Array.from({ length: 7 }, (_, index) => new Date(start.getFullYear(), start.getMonth(), start.getDate() + index));')
s = s.replace('.slice(0, 12).map', '.map')
s = s.replace('label === "Inbox" && <i className="ws-nav-badge">{0}</i>', 'false && <i className="ws-nav-badge">{0}</i>')
s = s.replace('<a href={path} key={path} onClick=', '<a href={path} key={path} aria-current={(path === "/app" ? pathname === path : pathname.startsWith(path)) ? "page" : undefined} onClick=')
s = s.replace('const canEdit = role === "owner" || role === "manager" || role === "accountant"; const canEditGst', 'const canEditCalendar = role === "owner" || role === "manager"; const canEdit = canEditCalendar || role === "accountant"; const canEditGst')
s = s.replace('readOnly={!canEdit} type="number"', 'readOnly={!canEditCalendar} type="number"')
s = s.replace('const payload: AnyRecord = { holdHours: Number(form.holdHours), discountLimitPercent: Number(form.discountLimitPercent) };', 'const payload: AnyRecord = canEditCalendar ? { holdHours: Number(form.holdHours), discountLimitPercent: Number(form.discountLimitPercent) } : {};')
s = s.replace('href="https://wa.me/918861241984" target="_blank" rel="noreferrer"', 'href={CREDIT.contact.link} target="_blank" rel="noopener noreferrer"')
s = s.replace('<div className="ws-credit">Design &amp; developed by <a href="https://www.mydesignnexus.in/" target="_blank" rel="noreferrer">mydesignnexus</a></div>', '<div className="ws-credit"><a href={CREDIT.url} target="_blank" rel="noopener noreferrer">{CREDIT.line}</a><p>Mantapa · Version 1.0.0</p></div>')
# Add actual links inside mouse-clickable table rows, preserving native table semantics.
start = s.index('function DataRow('); end = s.index('\nfunction PdfDownloadButton', start)
segment = s[start:end]
segment = segment.replace('<b>{getName(row)}</b>', '<a href={`/app/bookings/${idOf(row)}`}>{getName(row)}</a>', 1)
last = segment.rfind('<b>{getName(row)}</b>')
if last >= 0: segment = segment[:last] + segment[last:].replace('<b>{getName(row)}</b>', '<button type="button" className="ws-text-link" onClick={(event) => { event.stopPropagation(); onSelect?.(row); }}>{getName(row)}</button>', 1)
s = s[:start] + segment + s[end:]
p.write_text(s)
print('Focused frontend source repairs applied. Browser recheck required.')
p = root / 'client/src/pages/Workspace.tsx'
s = p.read_text()
start = s.index('function ReportsView('); end = s.index('\nfunction StepUpDialog', start)
s = s[:start] + '''function ReportsView({ data, onMenu, role }: { data: WorkspaceData; onMenu: () => void; role: WorkspaceRole }) {
  const reportsQuery = useQuery<AnyRecord>({ queryKey: ["reports", role], queryFn: () => apiFetch("/reports"), staleTime: 20_000 });
  const report = reportsQuery.data || {};
  const finance = Array.isArray(report.finance) ? report.finance[0] || {} : report.finance || {};
  const occupancy = Array.isArray(report.occupancy) ? report.occupancy : [];
  const funnel = Array.isArray(report.funnel) ? report.funnel : [];
  const canFinance = role !== "front desk";
  const canPipeline = role !== "accountant";
  const canOccupancy = role === "owner" || role === "manager";
  const stats = data.stats || {};
  return <><PageHeader meta={routeMeta["/app/reports"]} onMenu={onMenu} />
    {reportsQuery.isLoading ? <Card><LoadingRows count={4} /></Card> : reportsQuery.error ? <ErrorState error={reportsQuery.error} retry={() => reportsQuery.refetch()} /> : <>
      <div className="ws-inline-notice"><ShieldCheck size={16} /><span>{role === "front desk" ? "Pipeline reports only. Financial reports are limited to authorized roles." : role === "accountant" ? "Finance reports. Calendar and sales reports remain with the venue team." : "Live venue aggregates. Only verified payment records count as collected."}</span></div>
      {canFinance && <div className="ws-kpi-grid reports"><Kpi label="Booked value" value={money(first(finance.booked, stats.booked, 0))} note="Confirmed booking value" icon={<CircleDollarSign size={17} />} /><Kpi label="Collected" value={money(first(finance.collected, stats.collected, 0))} note="Verified payment records" tone="green" icon={<ShieldCheck size={17} />} /><Kpi label="Outstanding" value={money(first(finance.outstanding, stats.outstanding, stats.dues, 0))} note="From returned schedules" tone="danger" icon={<IndianRupee size={17} />} /></div>}
      <div className="ws-report-grid">
        {canOccupancy && <Card><SectionHeader title="Occupancy by state" />{occupancy.length ? <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Kind</th><th>State</th><th className="numeric">Slots</th></tr></thead><tbody>{occupancy.map((item: AnyRecord, index: number) => <tr key={index}><td>{title(item.kind)}</td><td>{title(item.status)}</td><td className="numeric">{item.count}</td></tr>)}</tbody></table></div> : <EmptyState title="No occupancy records" body="Calendar records will appear when a hold, booking or block is stored." action={<Button variant="secondary" onClick={() => go("/app/calendar")}>Open calendar</Button>} />}</Card>}
        {canPipeline && <Card><SectionHeader title="Enquiry funnel" />{funnel.length ? <div className="ws-funnel">{funnel.map((item: AnyRecord, index: number) => <div className="ws-funnel-row" key={index}><span>{title(first(item.stage, item.label))}</span><div><i style={{ width: `${Math.min(Number(first(item.value, item.count, 0)) / Math.max(...funnel.map((row: AnyRecord) => Number(first(row.value, row.count, 1))), 1) * 100, 100)}%` }} /></div><b>{first(item.value, item.count, 0)}</b></div>)}</div> : <EmptyState title="No enquiries recorded" body="The funnel uses the stages stored by the venue team." action={<Button variant="secondary" onClick={() => go("/app/enquiries")}>Open enquiries</Button>} />}</Card>}
      </div>
    </>}
  </>;
}
''' + s[end:]
register = '''function QuoteRegister({ data, onMenu, role }: { data: WorkspaceData; onMenu: () => void; role: WorkspaceRole }) {
  const quotes = data.quotes || [];
  const canBuild = ["owner", "manager", "front desk"].includes(role);
  return <><PageHeader meta={{ eyebrow: "Sales register", title: "Quotes", description: "Configured prices, approval status and the version shared with each family." }} onMenu={onMenu} action={canBuild ? <Button onClick={() => go("/app/quotes/new")} icon={<Plus size={16} />}>Build a quote</Button> : undefined} /><Card>{quotes.length ? <div className="ws-table-wrap"><table className="ws-table"><thead><tr><th>Family / event</th><th>Version</th><th>Status</th><th className="numeric">Total</th><th>Actions</th></tr></thead><tbody>{quotes.map(quote => { const enquiry = (data.enquiries || []).find(row => String(idOf(row)) === String(first(quote.enquiryId, quote.enquiry_id))); return <tr key={idOf(quote)}><td><a className="ws-text-link" href={`/app/quotes/${idOf(quote)}`}>{enquiry ? getName(enquiry) : `Quote ${idOf(quote)}`}</a></td><td>v{quote.version}</td><td><StatusPill value={quote.status} /></td><td className="numeric">{money(first(quote.totalPaise, quote.total, 0))}</td><td><a className="ws-text-link" href={`/app/quotes/${idOf(quote)}`}>Review <ArrowRight size={14} /></a></td></tr>; })}</tbody></table></div> : <EmptyState title="No quotes recorded" body="Create a quote from a configured rate card or package for an enquiry." action={canBuild ? <Button onClick={() => go("/app/quotes/new")}>Build a quote</Button> : undefined} />}</Card></>;
}

'''
s = s.replace('function GenericView(', register + 'function GenericView(')
s = s.replace('role="listbox"', 'aria-label="Workspace search results"')
s = s.replace('<aside className={`ws-sidebar ${open ? "is-open" : ""}`}>', '<aside className={`ws-sidebar ${open ? "is-open" : ""}`} role={open ? "dialog" : undefined} aria-modal={open || undefined} aria-label="Workspace navigation">')
p.write_text(s)
print('Quote register and permission-scoped reports implemented.')
