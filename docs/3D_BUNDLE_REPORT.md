<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# 3D bundle report

## Scope

This report covers the lazy staff sign-in 3D scene in `client/src/components/HallScene.tsx`. No portal, workspace, or document route uses the scene. The scene remains a real React Three Fiber render: it has a low-poly mantapa stage with four pillars, a curved torus canopy, rows of instanced chairs, instanced marigold lights, a key light, and a lightweight planar contact shadow.

## Changes made

- Removed the expensive `ContactShadows`, `OrbitControls`, `Instances`, and `Instance` Drei helpers.
- Kept Drei meaningful through a direct, tree-shakeable `RoundedBox` import for the bevelled floor, walls, stage, and canopy base.
- Replaced Drei `Instances` with native Three `instancedMesh` objects for chair seats, chair backs, and the string lights.
- Replaced the shader/FBO contact-shadow helper with a small translucent circular contact-shadow mesh.
- Kept `<Canvas dpr={[1, 1.5]} frameloop="demand">`; antialiasing is disabled and the renderer requests low power.
- The WebP poster is rendered first, so the initial sign-in paint does not wait for WebGL or the 3D chunk.
- The poster remains the fallback when WebGL is unavailable, `prefers-reduced-motion` is enabled, Save-Data is enabled, or `deviceMemory` is 4 GB or less.
- An `IntersectionObserver` mounts the Canvas only while the scene is visible; it returns to the poster when off screen. Pointer movement supplies a bounded 6-degree sign-in drift without adding a continuous animation loop.

## Measurement method

Measured from a clean production build with:

```sh
pnpm build
```

The Vite output was captured in `/tmp/mantapa-pnpm-build-final.log`. Exact byte counts below were measured from the resulting files in `dist/public/assets` with `wc -c` and `gzip -9 -c`.

## Results

| Item                                     | Raw bytes | gzip bytes | Notes                                                                                                     |
| ---------------------------------------- | --------: | ---------: | --------------------------------------------------------------------------------------------------------- |
| `client/src/components/HallScene.tsx`    |     9,273 |      2,987 | Source only; not a network asset                                                                          |
| Named lazy chunk `HallScene-DZC6ngXk.js` |   943,976 |    251,237 | Exact `gzip -9`; Vite reports 253.53 kB gzip                                                              |
| 3D network payload                       |   943,976 |    251,237 | No separate Three/R3F vendor chunk is emitted, so the named chunk contains the full transitive 3D payload |
| Initial app `index-Dls985Bf.js`          |   613,225 |    199,415 | Existing initial app chunk; not attributed to HallScene                                                   |
| Lazy Login route `Login-UGEmePxK.js`     |    10,287 |      2,922 | Route loader; not attributed to HallScene                                                                 |

### Budget status

The requested 200,000-byte gzip ceiling is **not met** by the actual production payload: the lazy named chunk and the total additional 3D network payload are both **251,237 bytes gzip**, leaving an exact residual of **51,237 bytes over budget** (25.6185% over 200,000 bytes).

The previous build was `HallScene-DI7u082C.js`: 963,929 raw bytes and 256,809 bytes with `gzip -9` (Vite reported 259.10 kB gzip). The optimized scene is therefore reduced by 19,953 raw bytes and 5,572 exact gzip bytes (2.17% exact-gzip reduction; 2.15% using Vite’s displayed values). This is an honest residual, not a claimed pass.

The remaining cost is the measured transitive React Three Fiber plus Three runtime required by the requested genuine WebGL scene. No further reduction is certified by this measured build. External runtimes and removal of the specified React Three Fiber scene were not used.

## Verification

- `pnpm build`: passes, including the Vite client build and server esbuild step.
- Vite emits the expected warning for the existing non-module `/api/platform/config.js` script in `client/index.html`; this is unrelated to HallScene.
- `pnpm exec tsc --noEmit`: blocked by one pre-existing unrelated error at `server/mantapa/index.ts:1282` (`ResultSetHeader` is not assignable to `ExecuteResult`). No HallScene diagnostic was reported.
- No runtime restart, database write, Git operation, or publish was performed.
