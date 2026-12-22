'use client';

/* The scroll loop writes into one shared mutable object that the WebGL frame loop reads every frame.
   That is deliberate: going through React state would re-render the page on every scroll tick. */
/* eslint-disable react-hooks/immutability */

import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import dynamic from 'next/dynamic';
import Link from 'next/link';
import { Logo } from '@/components/ui/Logo';
import Lenis from 'lenis';
import { useLanguage } from '@/context/LanguageContext';
import type { HomeState } from './HomeScene';

import { CONSTELLATIONS } from './constellations.data';
import { SERVICE_SKY, TEAM_SKY } from './sky';

const HomeScene = dynamic(() => import('./HomeScene'), { ssr: false });

const clamp = (v: number, a = 0, b = 1) => Math.min(b, Math.max(a, v));

const FOOT_LINKS: [string, string][] = [
    ['/services', 'nav.services'],
    ['/work', 'nav.work'],
    ['/process', 'nav.process'],
    ['/about', 'nav.about'],
    ['/contact', 'nav.startProject'],
];

const PROJECTS = [
    { id: 'academix', name: 'Academix', key: 'academix' },
    { id: 'ecofit', name: 'EcoFit', key: 'ecofit' },
    { id: 'nclake', name: 'NC Lake Homes', key: 'nclake' },
    { id: 'selecttech', name: 'SelectTech Inc', key: 'selecttech' },
    { id: 'selectsecurity', name: 'Select Tech Security', key: 'selectsecurity' },
    { id: 'homesley', name: 'Homesley Dental of Lenoir', key: 'homesley' },
    { id: 'gialai', name: 'Gia Lai Innovation Centre', key: 'gialai' },
];

const SERVICE_KEYS = ['ux', 'building', 'hosting', 'maintenance', 'automation', 'analytics'] as const;
const TEAM_KEYS = ['ux', 'building', 'hosting'] as const;
const STEP_KEYS = ['step1', 'step2', 'step3', 'step4'] as const;

/* Real constellations, one per service. The lines and stars come from the sky catalogue in
   constellations.data.ts (BSD, d3-celestial). Each service is paired with the constellation
   whose meaning it matches: Cassiopeia for design (a throne seen from every side), Orion for
   building (the hunter who builds the framework of a sky), Ursa Minor for hosting (Polaris,
   the fixed point everything turns around), Auriga for maintenance (the charioteer who keeps
   going), Lyra for automation (a lyre that repeats its own notes), Ursa Major for analytics
   (the Big Dipper, the oldest measuring tool). */
function Constellation({ sky, active }: { sky: string; active: boolean }) {
    const c = CONSTELLATIONS[sky];
    return (
        <svg viewBox="0 0 100 70" className="hx-const" aria-hidden="true">
            {c.field.map(([x, y, m], i) => (
                <circle
                    key={i}
                    cx={x}
                    cy={y}
                    r={Math.max(0.25, 1.1 - m * 0.18)}
                    className="hx-const-field"
                />
            ))}
            {c.segs.map((seg, i) => (
                <polyline
                    key={i}
                    points={seg.map((p) => p.join(',')).join(' ')}
                    className="hx-const-line"
                    data-active={active}
                />
            ))}
            {c.segs.flat().map(([x, y], i) => (
                <circle key={i} cx={x} cy={y} r={0.7} className="hx-const-star" data-active={active} />
            ))}
        </svg>
    );
}

function ConstellationList({
    items,
    sky,
    hint,
    columns,
}: {
    items: { title: string; text: string }[];
    sky: readonly string[];
    hint: string;
    columns: number;
}) {
    const [active, setActive] = useState<number | null>(null);
    return (
        <div>
            <ul className="hx-const-grid" style={{ ['--cols' as string]: columns }}>
                {items.map((it, i) => (
                    <li key={it.title}>
                        <button
                            type="button"
                            className="hx-const-btn"
                            data-active={active === i}
                            onMouseEnter={() => setActive(i)}
                            onMouseLeave={() => setActive(null)}
                            onFocus={() => setActive(i)}
                            onBlur={() => setActive(null)}
                            onClick={() => setActive(i)}
                        >
                            <Constellation sky={sky[i]} active={active === i} />
                            <span className="hx-const-name">{it.title}</span>
                        </button>
                    </li>
                ))}
            </ul>
            <p className="hx-const-text" aria-live="polite">
                {active === null ? <span className="hx-muted">{hint}</span> : items[active].text}
            </p>
        </div>
    );
}

/* The same card three times, masked by the pointer: interface, structure, code. */
function XRayCard() {
    const { t } = useLanguage();
    const ref = useRef<HTMLDivElement>(null);

    const move = (e: React.PointerEvent<HTMLDivElement>) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--x', `${e.clientX - r.left}px`);
        el.style.setProperty('--y', `${e.clientY - r.top}px`);
        el.style.setProperty('--on', '1');
    };
    const leave = () => ref.current?.style.setProperty('--on', '0');

    const body = (kind: 'ui' | 'wire') => (
        <div className="hx-xr-body" data-kind={kind}>
            <div className="hx-xr-title">{t('landing.cardTitle')}</div>
            <div className="hx-xr-field">
                <span>{t('landing.cardEmail')}</span>
                <div className="hx-xr-input" />
            </div>
            <div className="hx-xr-field">
                <span>{t('landing.cardNote')}</span>
                <div className="hx-xr-input hx-xr-tall" />
            </div>
            <div className="hx-xr-btn">{t('landing.cardSend')}</div>
        </div>
    );

    return (
        <div ref={ref} className="hx-xr" onPointerMove={move} onPointerLeave={leave}>
            <div className="hx-xr-layer">{body('ui')}</div>
            <div className="hx-xr-layer hx-xr-wire" aria-hidden="true">{body('wire')}</div>
            <pre className="hx-xr-layer hx-xr-code" aria-hidden="true">{`.brief {
  display: grid;
  gap: 16px;
  padding: 28px;
}
.brief input {
  height: 44px;
  border: 1px solid var(--line);
}
.brief button {
  background: var(--brass);
  color: var(--ground);
}`}</pre>
        </div>
    );
}

export default function HomeExperience() {
    const { t } = useLanguage();

    const root = useRef<HTMLDivElement>(null);
    const manifestoSec = useRef<HTMLElement>(null);
    const processSec = useRef<HTMLElement>(null);
    const servicesSec = useRef<HTMLElement>(null);
    const closeSec = useRef<HTMLElement>(null);
    const closeCopy = useRef<HTMLDivElement>(null);
    const closeFoot = useRef<HTMLElement>(null);
    const workSec = useRef<HTMLElement>(null);
    const words = useRef<(HTMLSpanElement | null)[]>([]);

    const [step, setStep] = useState(0);
    const [svc, setSvc] = useState(0);
    const [hover, setHover] = useState(-1);

    const [state] = useState<HomeState>(() => ({
        progress: 0,
        reduced: false,
        stage: { process: 0, work: 0, step: 0, service: 0, serviceActive: 0, serviceLocal: 0, converge: 0, morph: 0, burst: 0, word: 0, svS0: 0, svS1: 0, svApproach: 0, workLocal: 0 },
        onHover: () => {},
        onOpen: () => {},
    }));

    const openProject = useCallback((i: number) => {
        window.location.assign(`/showcase#${PROJECTS[i].id}`);
    }, []);

    useEffect(() => {
        state.onHover = setHover;
        state.onOpen = openProject;
    }, [state, openProject]);

    useEffect(() => {
        state.stage.serviceActive = svc;
    }, [state, svc]);

    const manifesto = t('landing.manifesto');
    const manifestoWords = useMemo(() => manifesto.split(' '), [manifesto]);

    useEffect(() => {
        const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
        state.reduced = reduced;

        let lenis: Lenis | null = null;
        let raf = 0;
        if (!reduced) {
            lenis = new Lenis({ lerp: 0.1, smoothWheel: true });
            const loop = (time: number) => {
                lenis?.raf(time);
                raf = requestAnimationFrame(loop);
            };
            raf = requestAnimationFrame(loop);
        }

        let lastStep = 0;
        let lastSvc = -1;
        const update = () => {
            const el = root.current;
            if (!el) return;
            const vh = window.innerHeight;
            const total = Math.max(1, el.offsetHeight - vh);
            const top = el.getBoundingClientRect().top;
            state.progress = clamp(-top / total);

            /* A pinned section's 3D object shows only while its sticky block is on screen:
               it fades in as the section enters, and is gone as soon as the block is released. */
            const presence = (s: HTMLElement | null) => {
                if (!s) return 0;
                const r = s.getBoundingClientRect();
                const enter = clamp((vh - r.top) / (vh * 0.35));
                const leave = clamp((r.bottom - vh * 0.9) / (vh * 0.1));
                return Math.min(enter, leave);
            };
            state.stage.process = presence(processSec.current);
            state.stage.work = presence(workSec.current);
            const rw = workSec.current?.getBoundingClientRect();
            state.stage.workLocal = rw ? clamp(-rw.top / Math.max(1, rw.height - vh)) : 0;
            /* Sections on the stream draw the light toward one point. */
            state.stage.converge = 0;
            /* The stream gathers into the loop across the whole run from Services into How We Work,
               and only once Services is pinned, not as it first scrolls into view. */
            const rs = servicesSec.current?.getBoundingClientRect();
            const rp = processSec.current?.getBoundingClientRect();
            const sL = rs ? clamp(-rs.top / Math.max(1, rs.height - vh)) : 0;
            const pL = rp ? clamp(-rp.top / Math.max(1, rp.height - vh)) : 0;
            const sm = (x: number) => x * x * (3 - 2 * x);
            if (rs) {
                state.stage.svS0 = (rs.top - top) / total;
                state.stage.svS1 = state.stage.svS0 + Math.max(0, rs.height - vh) / total;
                state.stage.svApproach = clamp((vh * 1.5 - rs.top) / (vh * 1.5));
            }
            state.stage.morph = 0.55 * sm(sL) + 0.45 * sm(clamp(pL / 0.5));
            /* The column blows apart into the Milky Way as the last step of How We Work ends. */
            state.stage.burst = clamp((pL - 0.82) / 0.18);
            /* Then the stars gather into the name as the closing section arrives and pins. */
            const rc = closeSec.current?.getBoundingClientRect();
            if (rc) {
                state.stage.word = clamp((vh * 0.95 - rc.top) / (vh * 0.95));
                const cL = clamp(-rc.top / Math.max(1, rc.height - vh));
                const copy = closeCopy.current;
                if (copy) {
                    const k = clamp((cL - 0.08) / 0.3);
                    copy.style.opacity = String(k);
                    copy.style.transform = `translateY(${(1 - k) * 18}px)`;
                    copy.style.pointerEvents = k > 0.5 ? 'auto' : 'none';
                }
                const foot = closeFoot.current;
                if (foot) {
                    const k = clamp((cL - 0.3) / 0.3);
                    foot.style.opacity = String(k);
                    foot.style.transform = `translateY(${(1 - k) * 14}px)`;
                    foot.style.pointerEvents = k > 0.5 ? 'auto' : 'none';
                }
            }

            const ps = processSec.current;
            if (ps) {
                const r = ps.getBoundingClientRect();
                const local = clamp(-r.top / Math.max(1, r.height - vh), 0, 0.999);
                const s = Math.floor(local * STEP_KEYS.length);
                state.stage.step = s;
                if (s !== lastStep) {
                    lastStep = s;
                    setStep(s);
                }
            }

            const ss = servicesSec.current;
            if (ss) {
                const r = ss.getBoundingClientRect();
                state.stage.service = presence(ss);
                const local = clamp(-r.top / Math.max(1, r.height - vh), 0, 0.999);
                state.stage.serviceLocal = local;
                const idx = Math.floor(local * SERVICE_SKY.length);
                if (idx !== lastSvc) {
                    lastSvc = idx;
                    setSvc(idx);
                }
            }

            const ms = manifestoSec.current;
            if (ms) {
                const r = ms.getBoundingClientRect();
                const local = clamp(-r.top / Math.max(1, r.height - vh));
                const n = words.current.length;
                words.current.forEach((w, i) => {
                    if (!w) return;
                    const k = clamp(local * 1.15 * n - i + 1);
                    w.style.opacity = String(0.16 + 0.84 * k);
                });
            }
        };

        update();
        window.addEventListener('scroll', update, { passive: true });
        window.addEventListener('resize', update);
        return () => {
            window.removeEventListener('scroll', update);
            window.removeEventListener('resize', update);
            cancelAnimationFrame(raf);
            lenis?.destroy();
            document.body.style.cursor = '';
        };
    }, [state, manifestoWords.length]);

    const services = SERVICE_KEYS.map((k) => ({
        title: t(`services.items.${k}.title`),
        text: t(`services.items.${k}.description`),
    }));
    const team = TEAM_KEYS.map((k) => ({
        title: t(`about.cylinders.${k}.title`),
        text: t(`about.cylinders.${k}.description`),
    }));

    const activeProject = PROJECTS[hover >= 0 ? hover : 0];

    return (
        <div ref={root} className="hx-root">
            <div className="hx-canvas" aria-hidden="true">
                <HomeScene state={state} />
            </div>

            {/* Hero */}
            <section className="hx-sec hx-hero">
                <div className="hx-wrap">
                    <h1 className="hx-h1">{t('landing.heroTitle')}</h1>
                    <p className="hx-lede">{t('hero.subtitle')}</p>
                    <div className="hx-actions">
                        <Link href="/contact" className="hx-btn hx-btn-solid">{t('hero.button')}</Link>
                        <Link href="/work" className="hx-btn hx-btn-line">{t('landing.heroSecondary')}</Link>
                    </div>
                </div>
            </section>

            {/* Manifesto: each word lights as you scroll */}
            <section ref={manifestoSec} className="hx-tall hx-manifesto">
                <div className="hx-pin">
                    <div className="hx-wrap">
                        <p className="hx-big">
                            {manifestoWords.map((w, i) => (
                                <span key={i} ref={(el) => { words.current[i] = el; }} className="hx-word">{w} </span>
                            ))}
                        </p>
                    </div>
                </div>
            </section>

            {/* Layers: the pointer reveals the structure under the interface */}
            <section className="hx-sec">
                <div className="hx-wrap hx-split">
                    <div>
                        <h2 className="hx-h2">{t('landing.layersTitle')}</h2>
                        <p className="hx-body">{t('landing.layersText')}</p>
                        <p className="hx-hint">{t('landing.layersHint')}</p>
                    </div>
                    <XRayCard />
                </div>
            </section>

            {/* Services: the chart is drawn in the scene; this column carries the words */}
            <section ref={servicesSec} className="hx-tall hx-services">
                <div className="hx-pin">
                    <div className="hx-wrap hx-split hx-split-services">
                        <div>
                            <h2 className="hx-h2">{t('services.title')} {t('services.titleGradient')}</h2>
                            <ol className="hx-svc-list">
                                {services.map((it, i) => (
                                    <li key={it.title}>
                                        <button
                                            type="button"
                                            className="hx-svc-btn"
                                            aria-current={svc === i}
                                            data-active={svc === i}
                                            onMouseEnter={() => setSvc(i)}
                                            onFocus={() => setSvc(i)}
                                            onClick={() => setSvc(i)}
                                        >
                                            {it.title}
                                        </button>
                                    </li>
                                ))}
                            </ol>
                            <p className="hx-svc-text" aria-live="polite">{services[svc].text}</p>
                            <Link href="/services" className="hx-link">{t('landing.servicesAll')}</Link>
                        </div>
                    </div>
                </div>
            </section>

            {/* Process: a lit orrery in the scene, one planet per step */}
            <section ref={processSec} className="hx-tall hx-process">
                <div className="hx-pin">
                    <div className="hx-wrap">
                        <h2 className="hx-h2">{t('process.title')} {t('process.titleGradient')}</h2>
                        <ol className="hx-steps">
                            {STEP_KEYS.map((k, i) => (
                                <li key={k} data-active={step === i}>
                                    <h3>{t(`process.steps.${k}.title`)}</h3>
                                    <p>{t(`process.steps.${k}.description`)}</p>
                                </li>
                            ))}
                        </ol>
                        <p className="hx-support">{t('process.support.title')} {t('process.support.titleGradient')}</p>
                    </div>
                </div>
            </section>

            {/* Work: the projects ride a column of light at the galaxy's core */}
            <section ref={workSec} className="hx-tall hx-work">
                <div className="hx-pin">
                    <div className="hx-wrap">
                        <h2 className="hx-h2">{t('landing.workLead')}</h2>
                        <div className="hx-work-info">
                            <h3>{activeProject.name}</h3>
                            <p>{t(`work.projects.${activeProject.key}.description`)}</p>
                            <Link href={`/showcase#${activeProject.id}`} className="hx-link">{t('landing.workOpen')}</Link>
                        </div>
                        <ul className="hx-work-links">
                            {PROJECTS.map((p) => (
                                <li key={p.id}><Link href={`/showcase#${p.id}`}>{p.name}</Link></li>
                            ))}
                            <li><Link href="/showcase" className="hx-link">{t('landing.workAll')}</Link></li>
                        </ul>
                        <p className="hx-muted hx-work-hint">{t('landing.workHint')}</p>
                    </div>
                </div>
            </section>

            {/* Team */}
            <section className="hx-sec">
                <div className="hx-wrap">
                    <h2 className="hx-h2">{t('about.title')} {t('about.titleGradient')}</h2>
                    <ConstellationList items={team} sky={TEAM_SKY} hint={t('landing.teamHint')} columns={3} />
                    <Link href="/about" className="hx-link">{t('landing.teamLink')}</Link>
                </div>
            </section>

            {/* Close */}
            <section ref={closeSec} className="hx-closewrap">
                <div className="hx-pin hx-close-pin">
                    <div ref={closeCopy} className="hx-wrap hx-close">
                        <h2 className="hx-h2">{t('cta.title')}</h2>
                        <p className="hx-body">{t('cta.subtitle')}</p>
                        <div className="hx-actions">
                            <Link href="/contact" className="hx-btn hx-btn-solid">{t('cta.button')}</Link>
                        </div>
                    </div>

                    {/* The studio name is drawn by the stars in the middle of this screen; the footer sits under it. */}
                    <footer ref={closeFoot} role="contentinfo" className="hx-foot">
                        <div className="hx-wrap hx-foot-grid">
                            <div className="hx-foot-brand">
                                <Link href="/" aria-label="Loopers Lab"><Logo className="h-12 w-auto" /></Link>
                                <p>
                                    {t('footer.tagline')}
                                    <br />
                                    <span className="hx-foot-accent hx-gold">{t('footer.builtForTime')}</span>
                                </p>
                            </div>
                            <nav aria-label={t('footer.navigate')}>
                                <h3 className="hx-foot-h">{t('footer.navigate')}</h3>
                                <ul>
                                    {FOOT_LINKS.map(([href, key]) => (
                                        <li key={href}><Link href={href}>{t(key)}</Link></li>
                                    ))}
                                </ul>
                            </nav>
                            <div>
                                <h3 className="hx-foot-h">{t('footer.getInTouch')}</h3>
                                <a href="mailto:hello@looperslab.com" className="hx-foot-mail">hello@looperslab.com</a>
                            </div>
                        </div>
                        <div className="hx-wrap hx-foot-base">
                            <p>(c) {new Date().getFullYear()} Loopers Lab. {t('footer.allRightsReserved')}</p>
                            <p>{t('footer.taglineBottom')}</p>
                        </div>
                    </footer>
                </div>
            </section>

            <style>{`
.hx-root{--ground:#0A0A0B;--ink:#F4EFE6;--muted:#A39E94;--brass:#F2B91B;--metal:linear-gradient(115deg,#B77A06 0%,#F6C12C 26%,#FFF0A0 42%,#F2B91B 58%,#C98A08 100%);--line:#2a2a2d;position:relative;color:var(--ink);font-family:var(--font-inter),system-ui,sans-serif}
.hx-canvas{position:fixed;inset:0;z-index:0;pointer-events:none}
.hx-wrap{position:relative;z-index:1;width:min(1200px,100% - 48px);margin-inline:auto}
.hx-sec{position:relative;z-index:1;min-height:100svh;display:flex;align-items:center;padding:120px 0}
.hx-hero{align-items:center;padding-top:140px}
.hx-tall{position:relative;z-index:1;height:300svh}
.hx-process{height:560svh}
.hx-services{height:560svh}
.hx-split-services{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
.hx-svc-list{list-style:none;display:grid;gap:4px;margin-top:36px}
.hx-svc-btn{width:100%;text-align:left;padding:10px 0 10px 16px;border-left:1px solid var(--line);color:var(--muted);font-size:1.02rem;transition:color .25s,border-color .25s}
.hx-svc-btn[data-active=true]{color:var(--ink);border-color:var(--brass)}
.hx-svc-btn:hover{color:var(--ink)}
.hx-svc-text{margin-top:28px;max-width:44ch;min-height:6.5em;font-size:1.02rem;line-height:1.6;color:#e6e0d4;text-shadow:0 1px 14px #000}
.hx-pin{position:sticky;top:0;height:100svh;display:flex;align-items:center}
/* No dark veil behind the copy: the galaxy shows through everywhere; text keeps its own shadow. */
.hx-hero::before{background:linear-gradient(90deg,rgba(3,3,5,.86) 0%,rgba(3,3,5,.58) 52%,rgba(3,3,5,.1) 88%)}
.hx-const-text{padding:16px 18px;border-radius:12px;background:rgba(10,10,11,.72)}
.hx-h1,.hx-h2,.hx-big,.hx-steps h3,.hx-work-info h3{font-family:var(--font-display),var(--font-inter),sans-serif;letter-spacing:-.02em}
.hx-h1{font-size:clamp(2.6rem,7vw,6rem);line-height:1.02;font-weight:600;max-width:15ch;text-wrap:balance}
.hx-h2{font-size:clamp(1.9rem,4.2vw,3.4rem);line-height:1.08;font-weight:600;max-width:20ch;text-wrap:balance}
.hx-h2-xl{font-size:clamp(2.2rem,5.4vw,4.4rem);max-width:18ch}
.hx-lede,.hx-body{margin-top:24px;max-width:46ch;font-size:clamp(1rem,1.3vw,1.15rem);line-height:1.6;color:#e6e0d4;text-shadow:0 1px 14px #000}
.hx-muted,.hx-hint{color:var(--muted)}
.hx-hint{margin-top:20px;font-size:.9rem}
.hx-actions{display:flex;flex-wrap:wrap;gap:12px;margin-top:36px}
.hx-btn{display:inline-flex;align-items:center;min-height:48px;padding:0 24px;border-radius:999px;font-weight:500;font-size:.98rem;transition:transform .2s,background .2s,border-color .2s}
.hx-btn:active{transform:translateY(1px) scale(.99)}
.hx-btn-solid{background:var(--metal);color:#1a1204;box-shadow:inset 0 1px 0 rgba(255,246,200,.55),inset 0 -1px 0 rgba(90,60,5,.35),0 6px 22px rgba(242,185,27,.18)}
.hx-btn-solid:hover{background:#d9b660}
.hx-btn-line{border:1px solid #4a4a4e;color:var(--ink)}
.hx-btn-line:hover{border-color:var(--ink)}
.hx-link{display:inline-block;margin-top:32px;color:var(--brass);font-weight:500;background:linear-gradient(currentColor,currentColor) 0 100%/0 1px no-repeat;transition:background-size .3s}
.hx-link:hover{background-size:100% 1px}
.hx-big{font-size:clamp(1.8rem,4.4vw,3.8rem);line-height:1.16;font-weight:600;max-width:24ch}
.hx-word{opacity:.16;transition:opacity .15s linear}
.hx-split{display:grid;grid-template-columns:1fr 1fr;gap:clamp(32px,6vw,96px);align-items:center}

.hx-xr{--x:50%;--y:50%;--on:0;position:relative;width:100%;max-width:460px;aspect-ratio:1/1.05;justify-self:end;background:#101012;border:1px solid var(--line);border-radius:14px;overflow:hidden;cursor:crosshair;touch-action:none}
.hx-xr-layer{position:absolute;inset:0;padding:28px;margin:0}
.hx-xr-body{display:grid;gap:18px}
.hx-xr-title{font-family:var(--font-display),sans-serif;font-size:1.4rem;font-weight:600}
.hx-xr-field{display:grid;gap:8px;font-size:.85rem;color:var(--muted)}
.hx-xr-input{height:44px;border:1px solid #3a3a3e;border-radius:8px;background:#17171a}
.hx-xr-tall{height:96px}
.hx-xr-btn{height:48px;display:grid;place-items:center;border-radius:999px;background:var(--metal);color:#1a1204;font-weight:600;box-shadow:inset 0 1px 0 rgba(255,246,200,.55),inset 0 -1px 0 rgba(90,60,5,.35)}
.hx-xr-wire{background:#0c1114;opacity:var(--on);-webkit-mask-image:radial-gradient(circle 130px at var(--x) var(--y),#000 96%,transparent);mask-image:radial-gradient(circle 130px at var(--x) var(--y),#000 96%,transparent)}
.hx-xr-wire *{background:transparent!important;color:#7fb4c4!important;border-color:#7fb4c4!important;border-style:dashed!important}
.hx-xr-code{background:#08090a;opacity:var(--on);font:12.5px/1.6 ui-monospace,SFMono-Regular,Menlo,monospace;color:#9fd0a8;white-space:pre;overflow:hidden;-webkit-mask-image:radial-gradient(circle 64px at var(--x) var(--y),#000 96%,transparent);mask-image:radial-gradient(circle 64px at var(--x) var(--y),#000 96%,transparent)}

.hx-const-grid{list-style:none;display:grid;grid-template-columns:repeat(var(--cols),1fr);gap:clamp(12px,2vw,28px);margin-top:48px}
.hx-const-btn{width:100%;display:grid;gap:12px;padding:20px;text-align:left;background:rgba(10,10,11,.55);border:1px solid var(--line);border-radius:12px;color:var(--ink);transition:transform .2s,border-color .2s}
.hx-const-btn:hover,.hx-const-btn[data-active=true]{transform:translateY(-2px);border-color:var(--brass)}
.hx-const{width:100%;height:auto}
.hx-const-field{fill:#cfc6b4;opacity:.55}
.hx-const-line{fill:none;stroke:#6b665c;stroke-width:.45;transition:stroke .25s}
.hx-const-line[data-active=true]{stroke:var(--brass)}
.hx-const-star{fill:#e9e2d3;transition:fill .25s}
.hx-const-star[data-active=true]{fill:var(--brass)}
.hx-const-name{font-weight:500;font-size:1rem}
.hx-const-text{margin-top:28px;min-height:4.8em;max-width:62ch;font-size:1.02rem;line-height:1.6;color:#d8d2c6}

.hx-steps{list-style:none;display:grid;gap:6px;margin-top:40px;max-width:44ch}
.hx-steps li{padding:14px 0 14px 18px;border-left:1px solid var(--line);opacity:.4;transition:opacity .35s,border-color .35s}
.hx-steps li[data-active=true]{opacity:1;border-color:var(--brass)}
.hx-steps h3{font-size:1.25rem;font-weight:600}
.hx-steps p{margin-top:6px;font-size:.95rem;line-height:1.55;color:#cfc9bd;display:none}
.hx-steps li[data-active=true] p{display:block}
.hx-support{margin-top:28px;color:var(--brass);font-weight:500}

.hx-work-info{margin-top:24px;max-width:42ch;min-height:8rem}
.hx-work-info h3{font-size:1.5rem;font-weight:600}
.hx-work-info p{margin-top:8px;line-height:1.55;color:#d8d2c6}
.hx-work-info .hx-link{margin-top:14px}
.hx-work-links{list-style:none;display:flex;flex-wrap:wrap;gap:8px 24px;margin-top:8px}
.hx-work-links a{color:var(--muted);transition:color .2s}
.hx-work-links a:hover{color:var(--ink)}
.hx-work-links .hx-link{margin-top:0}

.hx-work{height:560svh}
.hx-work .hx-h2{font-size:clamp(1.7rem,2.7vw,2.5rem);max-width:12ch}
.hx-work-info{max-width:25ch}
.hx-work .hx-work-links{flex-direction:column;gap:6px;max-width:25ch}
.hx-work-hint{margin-top:20px;font-size:.9rem}
.hx-closewrap{position:relative;z-index:1;height:240svh}
.hx-close-pin{flex-direction:column;align-items:stretch;justify-content:space-between;padding:14svh 0 0}
.hx-close{text-align:center;opacity:0}
.hx-root footer.hx-foot{position:relative;z-index:1;background:transparent}
.hx-foot{opacity:0;padding:26px 0 20px;border-top:1px solid rgba(243,235,221,.12);text-shadow:0 1px 12px #000}
.hx-foot-grid{display:grid;grid-template-columns:1.5fr 1fr 1fr;gap:40px;align-items:start}
.hx-foot-brand p{margin-top:14px;max-width:30ch;font-size:.92rem;line-height:1.55;color:#cfc9bd}
.hx-foot span{text-shadow:none}
.hx-foot-accent{color:var(--brass)}
.hx-root .hx-gold{background:linear-gradient(100deg, #FFD24A 0%, #FFF0A0 38%, #F7C62B 68%, #E8A912 100%);-webkit-background-clip:text;background-clip:text;color:transparent}
.hx-foot-h{font-size:.8rem;font-weight:500;letter-spacing:.02em;color:#a7a196;margin-bottom:12px}
.hx-foot ul{list-style:none;display:grid;gap:8px}
.hx-foot a{color:#e6e0d4;font-size:.95rem;transition:color .2s}
.hx-foot a:hover{color:var(--brass)}
.hx-foot-base{display:flex;justify-content:space-between;gap:16px;margin-top:22px;padding-top:14px;border-top:1px solid rgba(243,235,221,.08);font-size:.78rem;color:#8d887e}
.hx-close .hx-h2{font-size:clamp(1.5rem,2.8vw,2.3rem);max-width:30ch;margin:0 auto}
.hx-close .hx-body{margin:12px auto 0}
.hx-close .hx-actions{justify-content:center;margin-top:24px}
@media (max-width:900px){
  .hx-split,.hx-split-services{grid-template-columns:1fr}
  .hx-services .hx-pin{align-items:flex-start;padding-top:110px}
  .hx-xr{justify-self:start}
  .hx-const-grid{--cols:2!important}
  .hx-work-info{min-height:9rem}
  .hx-process .hx-pin,.hx-work .hx-pin{align-items:flex-start;padding-top:110px}
}
@media (max-width:560px){.hx-const-btn{padding:12px;gap:8px}.hx-const-name{font-size:.88rem}}
@media (prefers-reduced-motion:reduce){.hx-word{opacity:1!important}.hx-btn,.hx-link,.hx-const-btn{transition:none}}
            `}</style>
        </div>
    );
}
