<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Deployment startup fix

## Incident

Checkpoint `cf4ea1174c70ec6e5450c85bd4c2471a2291fb25` failed its deployment startup health check on 7 December 2026. The container exited while `prepareScheduling()` attempted to read `/app/dist/003_scheduling.sql`.

## Root cause

`server/mantapa/scheduling.ts` used `new URL("./003_scheduling.sql", import.meta.url)`. The production server is bundled to `/app/dist/index.js`, so the resolved migration path became `/app/dist/003_scheduling.sql`. The Dockerfile copies checked-in source files into `/app`, but the build emits the bundled JavaScript and `dist/public`; it does not copy the SQL migration beside `dist/index.js`. The other Mantapa migration loaders already resolve from `process.cwd()/server/mantapa`.

## Correction

Scheduling now resolves the checked-in migration from:

`path.join(process.cwd(), "server", "mantapa", "003_scheduling.sql")`

This matches the production Docker layout (`WORKDIR /app`, `COPY . .`) and the existing migration-loading convention. It does not move, rewrite, or regenerate database data.

## Verification

- `pnpm check` passed.
- `pnpm vitest run server/mantapa/scheduling.test.ts` passed: 8 tests.
- `pnpm test` passed: 214 tests in 10 files.
- `pnpm build` completed successfully.
- `server/mantapa/003_scheduling.sql` exists in the checked-in production build context.
- `git diff --check` passed.
- No `.env` file was staged or modified.

The deployment retry must use the new saved checkpoint, not the failed checkpoint. Publication success is not claimed until the managed publish operation reports it.
