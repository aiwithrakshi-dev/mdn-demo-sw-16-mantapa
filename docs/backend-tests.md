<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
<!-- mydesignnexus -->
# Backend evidence

**Run date:** 2026-12-04. This is measured implementation evidence, not an exhaustive audit or production certification.

## Passed checks

- `pnpm exec vitest run server/mantapa`: **passed**, 3 files / 15 tests. This includes six accounting tests, six scheduling tests, shared date/money tests, and the live MySQL temporary-table concurrency test with 20 parallel attempts and exactly one successful unique occupancy insert.
- Backend-focused strict TypeScript check (`pnpm exec tsc --noEmit` filtered to `server/mantapa`, `server/_core/index.ts`, and `shared/dates.ts`/`shared/money.ts`): **no diagnostics** after accounting/scheduling integration. The repository-wide command still reports unrelated pre-existing frontend diagnostics in `client/src`.
- Additive migration/seed preparation through `prepareMantapa()`: **completed** against the provided `DATABASE_URL`; `mantapa_seed_versions` contains exactly one `demo-v1` marker.
- Seed aggregate verification by stable venue slug: `kaveri-convention-centre-demo` has **230 enquiries, 231 bookings, 18 active holds**; `gokula-kalyana-mantapa-demo` is isolated and has no Kaveri rows; **7** password-hash accounts exist. The February demo booking uses the documented fictional `demo-family` portal token.
- Database connectivity was verified with `SELECT 1` after the interrupted seed-checker connection pressure cleared. No resident server was started by this subtask; the parent-managed dev process was observed separately and left under parent control.

## Implemented invariant coverage

- Sessions store only SHA-256 token hashes; passwords use bcrypt cost 12; cookie and bearer-token authentication both work through the same resolver.
- Every staff resource query includes venue scope. Hold creation performs a transaction plus unique active occupancy key. Hold expiry matches exact `holder_id` and venue, preventing an old expiry from releasing a newer occupant.
- Hold, quote, payment, and vendor writes verify referenced venue ownership. Vendor reads/responds are scoped to the authenticated vendor user. Payment verification requires an accepted quote, active held occupancy, and an existing-booking check inside the conversion transaction.
- Accounting and scheduling modules are registered on `/api/v1`; their additive migrations run during preparation, and the scheduler worker starts from the server entrypoint after preparation.

## Not claimed as passed

No Playwright/browser audit, full HTTP route matrix, persistence-restart test, storage-presign integration, or exhaustive feature audit was run here. The wider requirements still contain domain areas outside this backend slice (for example combinations, full rate cards/packages, complete ledger/refund workflows, and DPDP export/deletion). PDFs fall back to the accounting module’s managed-storage path only when storage credentials are available; the runtime does not fabricate a successful storage upload.
