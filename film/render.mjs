/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */
import fs from 'node:fs/promises';
import path from 'node:path';
import http from 'node:http';
import { fileURLToPath } from 'node:url';
import { spawn } from 'node:child_process';
import { chromium } from '@playwright/test';

const FILM_DIR = path.dirname(fileURLToPath(import.meta.url));
const PROJECT_DIR = path.dirname(FILM_DIR);
const OUTPUT_DIR = path.join(FILM_DIR, 'output');
const TMP_DIR = path.join(FILM_DIR, '.render-frames');
const SCRIPT_PATH = path.join(FILM_DIR, 'script.json');
const TIMELINE_PATH = path.join(FILM_DIR, 'timeline.json');
const GAP_SECONDS = 0.65;
const FPS = 30;
const AUDIO_RATE = 48000;
const CREDIT_COMMENT = 'Design & developed by mydesignnexus — https://www.mydesignnexus.in/';
const args = new Set(process.argv.slice(2));
const preview = args.has('--preview');
const renderRequested = args.has('--render');
const checkRequested = args.has('--check-assets');
const probeRequested = args.has('--probe');
const keepFrames = args.has('--keep-frames');

const readJson = async (file) => JSON.parse(await fs.readFile(file, 'utf8'));
const exists = async (file) => fs.access(file).then(() => true).catch(() => false);

function run(command, commandArgs, options = {}) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, commandArgs, { cwd: PROJECT_DIR, stdio: options.quiet ? ['ignore', 'pipe', 'pipe'] : 'inherit' });
    let stdout = '';
    let stderr = '';
    child.stdout?.on('data', (chunk) => { stdout += chunk; });
    child.stderr?.on('data', (chunk) => { stderr += chunk; });
    child.on('error', reject);
    child.on('close', (code) => code === 0 ? resolve({ stdout, stderr }) : reject(new Error(`${command} ${commandArgs.join(' ')} exited with ${code}\n${stderr}`)));
  });
}

async function probeAudio(file) {
  const { stdout } = await run('/usr/bin/ffprobe', ['-v', 'error', '-show_entries', 'format=duration:stream=sample_rate,channels,codec_name', '-of', 'json', file], { quiet: true });
  const result = JSON.parse(stdout);
  const stream = result.streams?.[0] || {};
  const duration = Number(result.format?.duration || 0);
  const sampleRate = Number(stream.sample_rate || 0);
  if (!duration || !sampleRate || ![16000, 22050, 24000, 44100, 48000].includes(sampleRate)) {
    throw new Error(`Audio ${path.relative(FILM_DIR, file)} must be a usable WAV at a common sample rate; duration=${duration}, sample_rate=${stream.sample_rate || 'unknown'}.`);
  }
  if (sampleRate !== AUDIO_RATE) console.warn(`Warning: ${path.relative(FILM_DIR, file)} is ${sampleRate} Hz; final mix will be normalized to ${AUDIO_RATE} Hz.`);
  return { duration, sampleRate, channels: Number(stream.channels || 1), codec: stream.codec_name };
}

function wordCount(text) { return text.trim().split(/\s+/).filter(Boolean).length; }
function secondsToVtt(seconds) {
  const ms = Math.round(seconds * 1000);
  const hh = String(Math.floor(ms / 3600000)).padStart(2, '0');
  const mm = String(Math.floor((ms % 3600000) / 60000)).padStart(2, '0');
  const ss = String(Math.floor((ms % 60000) / 1000)).padStart(2, '0');
  const mmm = String(ms % 1000).padStart(3, '0');
  return `${hh}:${mm}:${ss}.${mmm}`;
}

async function checkInputs(script) {
  const missingAudio = [];
  const missingScreens = [];
  for (const chapter of script.chapters) {
    const audio = path.join(FILM_DIR, 'audio', `${chapter.id}.wav`);
    if (!(await exists(audio))) missingAudio.push(path.relative(FILM_DIR, audio));
    if (chapter.screenAsset) {
      const screen = path.join(FILM_DIR, chapter.screenAsset);
      if (!(await exists(screen))) missingScreens.push(path.relative(FILM_DIR, screen));
    }
  }
  if (missingAudio.length || missingScreens.length) {
    const lines = ['Film prerequisites are incomplete; no media was rendered.'];
    if (missingAudio.length) lines.push(`Missing narration WAVs:\n  ${missingAudio.join('\n  ')}`);
    if (missingScreens.length) lines.push(`Missing real-app captures:\n  ${missingScreens.join('\n  ')}`);
    lines.push('Supply the parent-generated native WAVs and final-app captures, then rerun this command.');
    throw new Error(lines.join('\n'));
  }
}

async function buildTimeline(script, { allowMissing = false } = {}) {
  const chapters = [];
  const missingAudio = [];
  let cursor = 0;
  for (const chapter of script.chapters) {
    const audioPath = path.join(FILM_DIR, 'audio', `${chapter.id}.wav`);
    let audio;
    if (await exists(audioPath)) {
      try { audio = await probeAudio(audioPath); } catch (error) {
        if (!allowMissing) throw error;
        missingAudio.push(path.relative(FILM_DIR, audioPath));
      }
    } else if (!allowMissing) {
      throw new Error(`Missing narration WAV: ${path.relative(FILM_DIR, audioPath)}`);
    } else {
      missingAudio.push(path.relative(FILM_DIR, audioPath));
    }
    audio ||= { duration: chapter.kind === 'outro' ? 10 : chapter.kind === 'intro' ? 12 : 12, sampleRate: AUDIO_RATE, channels: 2, codec: 'silent-preview' };
    const start = cursor;
    const end = start + audio.duration;
    const beatDuration = audio.duration / chapter.narrationBeats.length;
    const beats = chapter.narrationBeats.map((beat, index) => ({
      id: beat.id,
      text: beat.text,
      start: start + index * beatDuration,
      end: start + (index + 1) * beatDuration,
      estimated: true,
      onScreen: beat.onScreen,
    }));
    chapters.push({ id: chapter.id, kind: chapter.kind, counter: chapter.counter, route: chapter.route || null, start, end, audioStart: start, audioDuration: audio.duration, beats });
    cursor = end + GAP_SECONDS;
  }
  return { version: 1, fps: FPS, gapSeconds: GAP_SECONDS, estimated: true, audio: { sampleRate: AUDIO_RATE, sources: chapters.map((chapter) => `audio/${chapter.id}.wav`) }, missingAudio, duration: chapters.at(-1).end, chapters };
}

async function writeTextOutputs(timeline, script) {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await fs.writeFile(TIMELINE_PATH, JSON.stringify(timeline, null, 2) + '\n');
  const captionLines = ['WEBVTT', ''];
  const chapterLines = ['WEBVTT', ''];
  const transcriptLines = [`# Mantapa product film transcript`, '', `> Timeline is ${timeline.estimated ? 'estimated from chapter WAV durations; word timestamps are still required for sync QA.' : 'based on measured word timestamps.'}`, ''];
  for (const [index, chapter] of timeline.chapters.entries()) {
    const scriptChapter = script.chapters.find((item) => item.id === chapter.id);
    chapterLines.push(`${index + 1}`, `${secondsToVtt(chapter.start)} --> ${secondsToVtt(chapter.end)}`, `${chapter.id} ${scriptChapter?.eyebrow || scriptChapter?.kind || 'Mantapa'}`, '');
    transcriptLines.push(`## ${chapter.id}${scriptChapter?.eyebrow ? ` · ${scriptChapter.eyebrow}` : ''}`, '');
    for (const beat of chapter.beats) {
      captionLines.push(beat.id, `${secondsToVtt(beat.start)} --> ${secondsToVtt(beat.end)}`, beat.text, '');
      transcriptLines.push(beat.text, '');
    }
  }
  await fs.writeFile(path.join(OUTPUT_DIR, 'captions.en.vtt'), captionLines.join('\n'));
  await fs.writeFile(path.join(OUTPUT_DIR, 'chapters.vtt'), chapterLines.join('\n'));
  await fs.writeFile(path.join(OUTPUT_DIR, 'transcript.md'), transcriptLines.join('\n'));
}

function serveFilm() {
  const mime = { '.html': 'text/html; charset=utf-8', '.css': 'text/css; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json; charset=utf-8', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.mp4': 'video/mp4' };
  const server = http.createServer(async (req, res) => {
    try {
      const urlPath = decodeURIComponent((req.url || '/').split('?')[0]);
      const relative = urlPath === '/' ? 'film-scene.html' : urlPath.replace(/^\/+/, '');
      const file = path.resolve(FILM_DIR, relative);
      if (!file.startsWith(FILM_DIR)) { res.writeHead(403); res.end('Forbidden'); return; }
      const data = await fs.readFile(file);
      res.writeHead(200, { 'Content-Type': mime[path.extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      res.end(data);
    } catch { res.writeHead(404); res.end('Not found'); }
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve({ server, port: server.address().port })));
}

async function buildAudioMix(timeline) {
  const voicePath = path.join(OUTPUT_DIR, 'voice-mix.wav');
  const padPath = path.join(OUTPUT_DIR, 'music-pad.wav');
  const mixPath = path.join(OUTPUT_DIR, 'master-mix.wav');
  const generatedMusicPath = path.join(FILM_DIR, 'audio', 'mantapa-background.mp3');
  const inputs = [];
  const filter = [];
  timeline.chapters.forEach((chapter, index) => {
    inputs.push('-i', path.join(FILM_DIR, 'audio', `${chapter.id}.wav`));
    filter.push(`[${index}:a]adelay=${Math.round(chapter.audioStart * 1000)}|${Math.round(chapter.audioStart * 1000)},apad[a${index}]`);
  });
  filter.push(`${timeline.chapters.map((_, index) => `[a${index}]`).join('')}amix=inputs=${timeline.chapters.length}:duration=longest:dropout_transition=0,loudnorm=I=-16:TP=-1.5:LRA=7[aout]`);
  await run('/usr/bin/ffmpeg', ['-y', ...inputs, '-filter_complex', filter.join(';'), '-map', '[aout]', '-ar', String(AUDIO_RATE), '-ac', '2', '-t', String(timeline.duration), voicePath], { quiet: true });
  const padFilter = '[0:a]volume=0.055,afade=t=in:st=0:d=0.8,afade=t=out:st=' + Math.max(0, timeline.duration - 2).toFixed(3) + ':d=2[pad]';
  const musicInput = await exists(generatedMusicPath)
    ? ['-stream_loop', '-1', '-i', generatedMusicPath]
    : ['-f', 'lavfi', '-i', `sine=frequency=196:sample_rate=${AUDIO_RATE}:duration=${timeline.duration}`];
  await run('/usr/bin/ffmpeg', ['-y', ...musicInput, '-filter_complex', padFilter, '-map', '[pad]', '-ar', String(AUDIO_RATE), '-ac', '2', '-t', String(timeline.duration), padPath], { quiet: true });
  const fadeStart = Math.max(0, timeline.duration - 1.5).toFixed(3);
  await run('/usr/bin/ffmpeg', ['-y', '-i', voicePath, '-i', padPath, '-filter_complex', `[0:a]afade=t=out:st=${fadeStart}:d=1.5[voice];[voice][1:a]amix=inputs=2:duration=longest:dropout_transition=0,loudnorm=I=-16:TP=-1.5:LRA=7[aout]`, '-map', '[aout]', '-ar', String(AUDIO_RATE), '-ac', '2', '-t', String(timeline.duration), mixPath], { quiet: true });
  return mixPath;
}

async function captureFrames(timeline) {
  await fs.rm(TMP_DIR, { recursive: true, force: true });
  await fs.mkdir(TMP_DIR, { recursive: true });
  const serverInfo = await serveFilm();
  const browser = await chromium.launch({ headless: true, executablePath: '/usr/bin/chromium', args: ['--no-sandbox', '--disable-setuid-sandbox'] });
  const page = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  await page.goto(`http://127.0.0.1:${serverInfo.port}/film-scene.html`, { waitUntil: 'networkidle' });
  const renderAssetMap = Object.fromEntries(await Promise.all(timeline.chapters.map(async (chapter) => {
    const source = scriptChapter(chapter.id);
    const image = source?.screenAsset;
    const video = image ? image.replace(/\.[^.]+$/, '.mp4') : undefined;
    const videoFile = video ? path.join(FILM_DIR, video) : '';
    return [chapter.id, { image, video: video && await exists(videoFile) ? video : undefined, route: source?.route }];
  })));
  const duration = preview ? Math.min(timeline.duration, 12) : timeline.duration;
  const frameCount = Math.ceil(duration * FPS);
  const keyframes = new Map();
  const keyFor = (chapter, localTime) => localTime < 0.35 ? 'intro' : localTime < 0.7 ? 'lead' : localTime < 1.2 ? 'support' : 'settled';
  const captureKeyframe = async (chapter, localTime, key) => {
    const cacheKey = `${chapter.id}:${key}`;
    if (keyframes.has(cacheKey)) return keyframes.get(cacheKey);
    await page.evaluate(({ id, assetMap, localTime }) => { window.__film.render(id, assetMap); return window.__film.seek(localTime); }, { id: chapter.id, assetMap: renderAssetMap, localTime });
    const keyPath = path.join(TMP_DIR, `key-${chapter.id}-${key}.png`);
    await page.screenshot({ path: keyPath, animations: 'disabled' });
    keyframes.set(cacheKey, keyPath);
    return keyPath;
  };
  for (let frame = 0; frame < frameCount; frame += 1) {
    const time = frame / FPS;
    const chapter = timeline.chapters.find((item) => time >= item.start && time < item.end) || timeline.chapters.at(-1);
    const localTime = Math.max(0, time - chapter.start);
    const keyPath = await captureKeyframe(chapter, localTime, keyFor(chapter, localTime));
    await fs.link(keyPath, path.join(TMP_DIR, `frame-${String(frame + 1).padStart(6, '0')}.png`));
    if (frame % FPS === 0) process.stdout.write(`captured ${Math.round(time)}s / ${Math.round(duration)}s\n`);
  }
  await browser.close();
  await new Promise((resolve) => serverInfo.server.close(resolve));
  return { duration, frameCount };
}

function scriptChapter(id) { return globalThis.__SCRIPT?.chapters?.find((item) => item.id === id); }
let script;

async function encodeFrames(captureDuration, mixPath) {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  const baseArgs = ['-y', '-framerate', String(FPS), '-i', path.join(TMP_DIR, 'frame-%06d.png'), '-i', mixPath, '-t', String(captureDuration), '-map', '0:v:0', '-map', '1:a:0', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', String(AUDIO_RATE), '-movflags', '+faststart', '-metadata', 'title=Mantapa product film', '-metadata', 'artist=mydesignnexus', '-metadata', `comment=${CREDIT_COMMENT}`];
  await run('/usr/bin/ffmpeg', [...baseArgs, path.join(OUTPUT_DIR, 'mantapa-product-film-1080p.mp4')]);
  await run('/usr/bin/ffmpeg', ['-y', '-i', path.join(OUTPUT_DIR, 'mantapa-product-film-1080p.mp4'), '-vf', 'scale=1280:720:flags=lanczos', '-c:v', 'libx264', '-profile:v', 'high', '-crf', '20', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-ar', String(AUDIO_RATE), '-movflags', '+faststart', '-metadata', 'title=Mantapa product film', '-metadata', 'artist=mydesignnexus', '-metadata', `comment=${CREDIT_COMMENT}`, path.join(OUTPUT_DIR, 'mantapa-product-film-720p.mp4')]);
  await run('/usr/bin/ffmpeg', ['-y', '-i', path.join(OUTPUT_DIR, 'mantapa-product-film-1080p.mp4'), '-c:v', 'libvpx-vp9', '-crf', '32', '-b:v', '0', '-c:a', 'libopus', '-b:a', '160k', '-metadata', 'title=Mantapa product film', '-metadata', 'artist=mydesignnexus', '-metadata', `comment=${CREDIT_COMMENT}`, path.join(OUTPUT_DIR, 'mantapa-product-film-1080p.webm')]);
}

async function encodePreview(captureDuration) {
  await fs.mkdir(OUTPUT_DIR, { recursive: true });
  await run('/usr/bin/ffmpeg', ['-y', '-framerate', String(FPS), '-i', path.join(TMP_DIR, 'frame-%06d.png'), '-t', String(captureDuration), '-c:v', 'libx264', '-profile:v', 'high', '-crf', '22', '-pix_fmt', 'yuv420p', '-movflags', '+faststart', '-metadata', 'title=Mantapa product film preview — incomplete', '-metadata', 'artist=mydesignnexus', '-metadata', `comment=${CREDIT_COMMENT}`, path.join(OUTPUT_DIR, 'mantapa-product-film-preview.mp4')]);
}

async function main() {
  script = await readJson(SCRIPT_PATH);
  globalThis.__SCRIPT = script;
  if (!checkRequested && !renderRequested && !probeRequested) {
    console.log('Usage: node film/render.mjs --probe | --check-assets | --render [--preview] [--keep-frames]');
    return;
  }
  if (!preview && !probeRequested) await checkInputs(script);
  const timeline = await buildTimeline(script, { allowMissing: preview });
  if (!preview && (timeline.duration < 100 || timeline.duration > 130)) throw new Error(`Measured film duration ${timeline.duration.toFixed(2)}s is outside the required 100–130s range.`);
  await writeTextOutputs(timeline, script);
  console.log(`Audio probe complete: ${timeline.duration.toFixed(2)}s across ${timeline.chapters.length} chapters.`);
  if (probeRequested) {
    console.log(`Measured timeline written to ${TIMELINE_PATH}; beat timings remain estimated until word timestamps are supplied.`);
    return;
  }
  if (preview) {
    const capture = await captureFrames(timeline);
    await encodePreview(capture.duration);
    if (!keepFrames) await fs.rm(TMP_DIR, { recursive: true, force: true });
    console.log(`Incomplete preview written to ${path.join(OUTPUT_DIR, 'mantapa-product-film-preview.mp4')}. It is silent and is not a QA or sync pass.`);
    return;
  }
  if (checkRequested && !renderRequested) { console.log('All narration and real-app capture prerequisites are present. No render was requested.'); return; }
  const mixPath = await buildAudioMix(timeline);
  const capture = await captureFrames(timeline);
  await encodeFrames(capture.duration, mixPath);
  if (!keepFrames) await fs.rm(TMP_DIR, { recursive: true, force: true });
  console.log(`Film render complete in ${OUTPUT_DIR}.`);
}

main().catch((error) => { console.error(error.message); process.exitCode = 1; });
