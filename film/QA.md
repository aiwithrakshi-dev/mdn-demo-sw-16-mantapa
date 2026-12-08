<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Product film QA

**Status: UNACCEPTED PRODUCTION DRAFT.** The measured film is rendered and embedded after the hero, but final acceptance remains blocked by the existing UI/feature gates and incomplete word-level/picture QA.

## Verified

- Rendered duration: **101.93 seconds**, inside the required 100–130 second window.
- Master: **1920×1080, 30 fps, H.264/AAC, 48 kHz stereo**.
- Derivative: **1280×720, 30 fps, H.264/AAC, 48 kHz stereo**.
- Web delivery: **1920×1080, 30 fps, VP9/Opus, 48 kHz stereo**.
- Measured master loudness: approximately **−16.2 LUFS integrated**, **−2.3 dBTP true peak**.
- Poster, English captions, chapter VTT, transcript, nine chapter clips and a public manifest are present under `client/public/film/`.
- Eight retained real-app captures are used; the renderer completed with no missing-asset panel.
- Landing integration is directly after the hero introduction and loads poster/video/captions/chapters lazily through `FilmSection`.
- Manifest status is intentionally `unaccepted-draft`; the landing copy says “Measured production draft · QA pending”.

## Still blocked

- `docs/acceptance-state.json` still has `uiAccepted: false` and `featureAccepted: false`; the full application acceptance checklist is not passed.
- Narration was regenerated as a single 93.90-second 192 kHz track and split into measured chapter durations; per-word timestamps were not regenerated from the new voice. Beat captions are therefore duration-derived, not word-aligned.
- New-voice WER and pronunciation review are not yet measured against the final track; the prior 9.3% WER result must not be reused as proof for this track.
- Every-second OCR/badge, whole-film picture review, mobile playback review and final feature/backend proof review remain to be run.
- The renderer currently creates chapter clips from the measured chapter timeline, but no separate clip-by-clip visual acceptance has been recorded.

## Exact next steps

1. Run the final UI/feature acceptance suite and update only the machine-readable flags when its evidence passes.
2. Generate or extract word timestamps from `narration-new.wav`, rerun WER and caption sync checks, and correct any pronunciation issues.
3. Run OCR at representative frames for the persistent logo/counter/mydesignnexus badge and manually inspect the full film and mobile source behavior.
4. Update this file and `film/manifest.json` from the measured evidence only; never change the status by hand to imply acceptance.
