/*!
 * Mantapa · Design & developed by mydesignnexus — https://www.mydesignnexus.in/
 * mydesignnexus
 */
import React, { useEffect, useMemo, useRef } from 'react';
import gsap from 'gsap';
import { useGSAP } from '@gsap/react';
import { APP_NAME, CREDIT } from '../shared/credits';
import { FILM_TOKENS } from './tokens';
import script from './script.json';

export type FilmTime = { chapterId: string; localTime: number; chapterTime: number };
export type ScreenAsset = { image?: string; video?: string; route?: string };
export type FilmSceneProps = { time: FilmTime; assets?: Record<string, ScreenAsset> };

gsap.registerPlugin(useGSAP);

const clamp = (value: number, min: number, max: number) => Math.min(max, Math.max(min, value));

function Logo({ dark = false, large = false }: { dark?: boolean; large?: boolean }) {
  return <div className={`film-logo ${dark ? 'film-logo--dark' : ''} ${large ? 'film-logo--large' : ''}`}>
    <span className="film-logo__mark" aria-hidden="true"><i /><i /><i /><i /><b /></span>
    <span>{APP_NAME}</span>
  </div>;
}

function Badge({ dark = false }: { dark?: boolean }) {
  return <div className={`film-badge ${dark ? 'film-badge--dark' : ''}`} aria-label={CREDIT.watermark}>
    <strong>{CREDIT.watermark}</strong><small>{CREDIT.watermarkSub}</small>
  </div>;
}

function BrowserFrame({ chapter, asset }: { chapter: any; asset?: ScreenAsset }) {
  return <div className="browser-frame">
    <div className="browser-topbar"><span className="browser-dots"><i /><i /><i /></span><span className="browser-url">mantapa.app{asset?.route || chapter.route || '/app'}</span><span className="browser-lock">⌁</span></div>
    <div className="browser-screen">
      {asset?.video ? <video src={asset.video} muted playsInline preload="auto" /> : asset?.image ? <img src={asset.image} alt={`${chapter.headline} real app screen`} /> : <div className="asset-missing"><strong>Real app capture required</strong><span>{chapter.screenAsset}</span></div>}
    </div>
  </div>;
}

export function FilmScene({ time, assets = {} }: FilmSceneProps) {
  const root = useRef<HTMLDivElement>(null);
  const chapter = useMemo(() => (script.chapters as any[]).find((item) => item.id === time.chapterId) || script.chapters[0], [time.chapterId]);
  const intro = chapter.kind === 'intro';
  const outro = chapter.kind === 'outro';
  const progress = clamp(time.chapterTime, 0, 15);

  useGSAP(() => {
    const ctx = gsap.context(() => {
      const tl = gsap.timeline({ paused: true, defaults: { ease: FILM_TOKENS.motion.enter } });
      tl.fromTo('.film-lead', { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: FILM_TOKENS.motion.lg }, 0)
        .fromTo('.film-bullet', { y: 12, autoAlpha: 0 }, { y: 0, autoAlpha: 1, duration: FILM_TOKENS.motion.md, stagger: FILM_TOKENS.motion.stagger }, 0.22)
        .fromTo('.film-highlight', { scale: 0.98, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: FILM_TOKENS.motion.md }, 0.55)
        .fromTo('.browser-frame', { scale: 0.98, autoAlpha: 0 }, { scale: 1, autoAlpha: 1, duration: FILM_TOKENS.motion.lg }, 0);
      tl.seek(progress, false);
    }, root);
    return () => ctx.revert();
  }, { scope: root, dependencies: [chapter.id, progress], revertOnUpdate: true });

  if (outro) return <main ref={root} className="film-scene film-scene--outro" data-chapter="09"><span className="outro-orb outro-orb--one" /><span className="outro-orb outro-orb--two" /><section className="outro-content"><Logo dark large /><h1 className="outro-tagline">Every date promised once.<br />Every rupee on record.</h1><p className="outro-detail">Convention halls · Kalyana mantapas · Banquet halls | Calendar, quotes, advances, GST</p><div className="outro-contact">{CREDIT.contact.label}: {CREDIT.contact.whatsapp} · Start Free Today</div><p className="outro-credit">{CREDIT.line}</p></section><Badge dark /></main>;

  return <main ref={root} className={`film-scene ${intro ? 'film-scene--intro' : 'film-scene--chapter'}`} data-chapter={chapter.id}>
    {intro && <><span className="intro-orb intro-orb--one" /><span className="intro-orb intro-orb--two" /></>}
    <header className="film-header"><Logo /><span className="film-counter">{chapter.counter}</span></header>
    <section className="film-copy"><span className="film-eyebrow film-lead">{chapter.eyebrow}</span><h1 className="film-headline film-lead">{chapter.headline}</h1>{chapter.subline && <p className="film-subline film-lead">{chapter.subline}</p>}{chapter.chips && <div className="film-chips film-lead">{chapter.chips.map((chip: string) => <span key={chip}>{chip}</span>)}</div>}{chapter.bullets && <ul className="film-bullets">{chapter.bullets.map((bullet: string) => <li className="film-bullet" key={bullet}><b>✓</b><span>{bullet}</span></li>)}</ul>}{chapter.highlight && <aside className="film-highlight"><strong>{chapter.highlight.title}</strong><span>{chapter.highlight.subline}</span></aside>}</section><section className="film-browser"><BrowserFrame chapter={chapter} asset={assets[chapter.id]} /></section>{intro && <aside className="film-intro-callout film-highlight"><strong>{chapter.highlight.title}</strong><span>{chapter.highlight.subline}</span></aside>}<Badge /></main>;
}

export default FilmScene;
