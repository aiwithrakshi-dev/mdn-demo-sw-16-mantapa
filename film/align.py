#!/usr/bin/env python3
# Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
# mydesignnexus
"""Align script words to native STT words; never interpolate absent timestamps."""
import json, re, difflib
from pathlib import Path
ROOT = Path(__file__).resolve().parent
script = json.loads((ROOT / 'script.json').read_text())
source = sorted((ROOT / 'audio').glob('narration_transcription_*.json'))[-1]
transcription = json.loads(source.read_text())
words = transcription['words']
timeline = json.loads((ROOT / 'timeline.json').read_text())

def tokens(text):
    return re.findall(r'[a-z0-9]+', text.lower())

def distance(a, b):
    previous = list(range(len(b)+1))
    for i, x in enumerate(a, 1):
        current = [i]
        for j, y in enumerate(b, 1):
            current.append(min(current[-1]+1, previous[j]+1, previous[j-1]+(x != y)))
        previous = current
    return previous[-1]

expected_text = ' '.join(beat['text'] for c in script['chapters'] for beat in c['narrationBeats'])
actual_text = transcription.get('full_text', ' '.join(w['text'] for w in words))
a, b = tokens(expected_text), tokens(actual_text)
raw_wer = distance(a, b)/len(a)
rows = []
for chapter, config in zip(timeline['chapters'], script['chapters']):
    available = [w for w in words if chapter['audioStart'] - .1 <= w['start'] < chapter['audioStart'] + chapter['audioDuration']]
    actual_tokens, actual_refs = [], []
    for w in available:
        for token in tokens(w['text']):
            actual_tokens.append(token)
            actual_refs.append(w)
    script_tokens, beat_indices = [], []
    for beat in config['narrationBeats']:
        start = len(script_tokens)
        script_tokens.extend(tokens(beat['text']))
        beat_indices.append((start, len(script_tokens)))
    matches = {}
    for block in difflib.SequenceMatcher(None, script_tokens, actual_tokens, autojunk=False).get_matching_blocks():
        for delta in range(block.size):
            matches[block.a+delta] = actual_refs[block.b+delta]
    for beat, (start, end) in zip(chapter['beats'], beat_indices):
        aligned = [matches[i] for i in range(start, end) if i in matches]
        if not aligned:
            rows.append({'id': beat['id'], 'status': 'FAIL', 'reason': 'No measured matching words'})
            continue
        beat['start'] = aligned[0]['start']
        beat['end'] = aligned[-1]['end']
        beat['estimated'] = False
        beat['words'] = [w for w in available if beat['start'] <= w['start'] < beat['end']]
        rows.append({'id': beat['id'], 'firstWord': aligned[0]['text'], 'actualStart': beat['start'], 'status': 'TIMESTAMP MEASURED; PICTURE NOT VERIFIED'})
    chapter['firstWordStart'] = available[0]['start'] if available else None
    chapter['cutOffsetMs'] = round((chapter['start'] - available[0]['start'])*1000) if available else None
    chapter['words'] = available

timeline['estimated'] = False
timeline['transcription'] = str(source.relative_to(ROOT))
timeline['rawWordErrorRate'] = round(raw_wer, 4)
timeline['pictureSyncVerified'] = False
(ROOT / 'timeline.json').write_text(json.dumps(timeline, indent=2)+'\n')
(ROOT / 'alignment.json').write_text(json.dumps({'source': str(source.relative_to(ROOT)), 'rawWER': raw_wer, 'rows': rows}, indent=2)+'\n')
report = ['<!-- Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/ -->', '# Film synchronization report', '', '**Status: NOT ACCEPTED.** Native word timestamps measured; final picture, recorder actions and final mixed soundtrack are not yet verified.', '', f'Raw script/transcript word error rate: **{raw_wer:.1%}**, threshold <5%. This raw comparison includes native STT spelling and telephone-number normalization differences; it is not silently adjusted to pass.', '', '| Beat | First measured word | Measured start (s) | Status |', '|---|---|---:|---|']
for row in rows:
    report.append(f"| {row['id']} | {row.get('firstWord','Not found')} | {row.get('actualStart','Not found')} | {row['status']} |")
report.extend(['', '## Unverified work', '', 'Final audio transcription, audible pronunciation, clause/bullet timing, recorded click timestamps, chapter cuts, highlight offsets, every-second badge/OCR checks and whole-film review remain pending. No rendering pass or production film acceptance is claimed.'])
(ROOT / 'SYNC_REPORT.md').write_text('\n'.join(report)+'\n')
print(json.dumps({'wordCount': len(words), 'rawWER': raw_wer, 'beatsMeasured': len(rows), 'pictureSyncVerified': False}, indent=2))
