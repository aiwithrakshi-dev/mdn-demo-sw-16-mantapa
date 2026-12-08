

The Reports view was additionally corrected to call `GET /api/v1/reports` and render its live `occupancy`, `funnel`, and `finance` payloads instead of relying on unavailable bootstrap placeholder arrays. The final `pnpm exec tsc --noEmit` check passed, and `pnpm run build:static` completed successfully; Vite emitted only its existing `/api/platform/config.js` module warning and chunk-size advisory.
