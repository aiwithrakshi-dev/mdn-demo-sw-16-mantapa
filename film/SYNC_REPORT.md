<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->
# Film synchronization report

**Status: NOT ACCEPTED.** The regenerated narration and measured chapter timeline are rendered, but word-level timestamps, WER and picture synchronization are not yet verified for the new voice.

The new narration file `film/audio/narration-new.wav` measures **93.90 seconds at 192 kHz mono**. It was split into nine chapter WAVs, resampled to 48 kHz, and allocated by the exact script word count. The renderer then measured those chapter files and produced a **101.95-second timeline including chapter gaps**. Caption beat boundaries are currently duration-derived within each measured chapter; they are not native word timestamps.

| Evidence | Measurement | Status |
|---|---:|---|
| Narration source | 93.90 s, 192 kHz mono | measured |
| Rendered master | 101.93 s, 30 fps | measured |
| Master integrated loudness | approximately −16.2 LUFS | measured |
| Master true peak | approximately −2.3 dBTP | measured |
| Word-level timestamps for regenerated voice | not supplied | pending |
| New-voice WER | not measured | pending |
| Picture/action sync review | not completed | pending |
| Badge/OCR review | not completed | pending |

The earlier 9.3% WER result belongs to the previous narration track and is not reused as evidence for this regenerated track. Final acceptance requires transcription of the new audio, WER under 5%, word-level caption timing, representative picture review, OCR/logo/counter checks and whole-film review.
