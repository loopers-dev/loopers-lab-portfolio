'use client';

import dynamic from 'next/dynamic';
import { useCallback, useEffect, useRef, useState } from 'react';
import Lenis from 'lenis';
import type { LoopState } from './LoopScene';

const LoopScene = dynamic(() => import('./LoopScene'), { ssr: false });

/* ───────────── Stations along the loop: scroll ranges [a, b] ───────────── */
const ST = [
    { id: 'hero', a: -1, b: 0.075, name: 'HERO' },
    { id: 'manifesto', a: 0.085, b: 0.17, name: 'MANIFESTO' },
    { id: 'proof', a: 0.18, b: 0.27, name: 'PROOF' },
    { id: 'build', a: 0.28, b: 0.39, name: 'BUILD' },
    { id: 'services', a: 0.4, b: 0.56, name: 'SERVICES' },
    { id: 'process', a: 0.57, b: 0.7, name: 'PROCESS' },
    { id: 'projects', a: 0.71, b: 0.82, name: 'PROJECTS' },
    { id: 'team', a: 0.83, b: 0.91, name: 'TEAM' },
    { id: 'cta', a: 0.92, b: 2, name: 'LOOP' },
];
const FADE = 0.018;
const clamp01 = (x: number) => Math.min(1, Math.max(0, x));
const visibility = (p: number, s: { a: number; b: number }) =>
    Math.min(clamp01((p - s.a) / FADE), clamp01((s.b - p) / FADE));

const MANIFESTO = 'We build systems, and we stay to keep them running.'.split(' ');

const SERVICES = [
    { name: 'UI / UX Design', text: 'Figma systems, prototypes and cross-device UX built for long-term product growth.', cx: 100, cy: 105, pts: [[-46, 14], [-16, -22], [14, 4], [44, -18], [30, 30]] },
    { name: 'Web Development', text: 'Custom web apps, portals, normalized databases and API architecture that hold up.', cx: 300, cy: 85, pts: [[-50, -6], [-20, 24], [8, -20], [34, 10], [52, -26]] },
    { name: 'DevOps & Hosting', text: 'Cloud setup, CI/CD pipelines, SSL hardening, backups and 24/7 monitoring.', cx: 500, cy: 115, pts: [[-44, 20], [-14, -16], [18, 12], [46, -10], [10, 38]] },
    { name: 'Maintenance', text: 'Patching, Core Web Vitals tuning and ongoing support so the site stays stable.', cx: 105, cy: 290, pts: [[-40, -18], [-6, 12], [24, -24], [48, 14], [-24, 36]] },
    { name: 'AI & Automation', text: 'LLM integration, chatbots and workflow automation that lower cost per process.', cx: 310, cy: 300, pts: [[-48, 10], [-18, -26], [12, 16], [30, -20], [52, 22]] },
    { name: 'Analytics', text: 'Dashboards, funnel analysis and KPI reporting for decisions backed by data.', cx: 500, cy: 280, pts: [[-42, -10], [-12, 22], [16, -18], [40, 18], [20, -40]] },
];

const PROCESS = [
    { t: 'Audit', d: 'Product, workflows and constraints are mapped before anything is built.' },
    { t: 'Design', d: 'UX direction, schema and API contracts agreed on paper first.' },
    { t: 'Build', d: 'Apps, integrations and pipelines delivered as one tested stack.' },
    { t: 'Support', d: 'We stay after launch. This orbit never closes.' },
];

const PROJECTS = [
    { n: '01', t: 'Fintech platform', m: 'Design system · Web app' },
    { n: '02', t: 'Logistics suite', m: 'Automation · Dashboards' },
    { n: '03', t: 'Clinic network', m: 'Booking · AI assistant' },
];

const TEAM: { x: number; y: number; k: 0 | 1 | 2; role: string }[] = [
    { x: 70, y: 150, k: 0, role: 'Systems Architect' },
    { x: 170, y: 80, k: 1, role: 'Backend Engineer' },
    { x: 250, y: 190, k: 2, role: 'Product Designer' },
    { x: 340, y: 100, k: 1, role: 'Frontend Engineer' },
    { x: 410, y: 210, k: 0, role: 'DevOps Lead' },
    { x: 490, y: 90, k: 2, role: 'UX Researcher' },
    { x: 560, y: 170, k: 1, role: 'AI Engineer' },
    { x: 220, y: 40, k: 2, role: 'Visual Designer' },
    { x: 450, y: 40, k: 0, role: 'Delivery Manager' },
];
const DISC = ['Architecture', 'Engineering', 'Design'];
const DISC_COLOR = ['#D4AF37', '#a98bff', '#3ccf9b'];

/* ───────────── X-ray card (UI / wireframe / code) ───────────── */
function XRayCard() {
    const ref = useRef<HTMLDivElement>(null);
    const onMove = useCallback((e: React.PointerEvent) => {
        const el = ref.current;
        if (!el) return;
        const r = el.getBoundingClientRect();
        el.style.setProperty('--x', `${e.clientX - r.left}px`);
        el.style.setProperty('--y', `${e.clientY - r.top}px`);
        el.style.setProperty('--on', '1');
    }, []);
    const onLeave = useCallback(() => ref.current?.style.setProperty('--on', '0'), []);

    return (
        <div ref={ref} className="xr" onPointerMove={onMove} onPointerLeave={onLeave}>
            <div className="xr-layer xr-ui">
                <div className="xr-row">
                    <span className="xr-dot" />
                    <b>Deploy status</b>
                    <i>live</i>
                </div>
                <div className="xr-big">99.98<small>%</small></div>
                <div className="xr-sub">Uptime · last 90 days</div>
                <div className="xr-bars">
                    {[40, 62, 48, 80, 66, 92, 74, 98].map((h, i) => (
                        <span key={i} style={{ height: `${h}%` }} />
                    ))}
                </div>
                <button type="button" className="xr-btn">View report</button>
            </div>
            <div className="xr-layer xr-wire" aria-hidden="true">
                <div className="w-box" style={{ left: 22, top: 22, width: 170, height: 22 }}><em>row · gap 8</em></div>
                <div className="w-box" style={{ left: 22, top: 58, width: 150, height: 64 }}><em>display / 64px</em></div>
                <div className="w-box" style={{ left: 22, top: 130, width: 190, height: 16 }}><em>caption</em></div>
                <div className="w-box" style={{ left: 22, top: 158, width: 300, height: 56 }}><em>chart · 8 cols · 4px</em></div>
                <div className="w-box w-gold" style={{ left: 22, top: 226, width: 112, height: 36 }}><em>cta · r 99</em></div>
                <span className="w-dim" style={{ left: 232, top: 22 }}>24 / 24</span>
            </div>
            <div className="xr-layer xr-code" aria-hidden="true">
                <pre>{`.status {
  color: var(--gold);   /* #D4AF37 */
  font: 700 64px/1 display;
  tracking: -0.04em;
}
<Chart data={uptime}
  motion="reduced-safe" />`}</pre>
            </div>
            <div className="xr-ring" aria-hidden="true" />
        </div>
    );
}

export default function LoopPrototype() {
    const state = useRef<LoopState>({ progress: 0, reduced: false });
    const stationEls = useRef<(HTMLElement | null)[]>([]);
    const fpsEl = useRef<HTMLElement>(null);
    const loadEl = useRef<HTMLElement>(null);
    const loopEl = useRef<HTMLElement>(null);
    const stEl = useRef<HTMLElement>(null);
    const dotsEl = useRef<HTMLDivElement>(null);
    const lenisRef = useRef<Lenis | null>(null);
    const [svc, setSvc] = useState(-1);
    const [who, setWho] = useState(-1);

    useEffect(() => {
        const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
        state.current.reduced = mq.matches;

        // Everything scroll-driven writes straight to the DOM: no React render per frame
        const apply = (p: number) => {
            let best = 0;
            let bestV = -1;
            ST.forEach((s, i) => {
                const el = stationEls.current[i];
                if (!el) return;
                const v = visibility(p, s);
                if (v > bestV) {
                    bestV = v;
                    best = i;
                }
                el.style.opacity = String(v);
                el.style.transform = `translateY(${(1 - v) * 24}px)`;
                el.style.pointerEvents = v > 0.6 ? 'auto' : 'none';
                el.style.visibility = v > 0.01 ? 'visible' : 'hidden';
                const lp = clamp01((p - s.a) / (s.b - s.a));
                el.style.setProperty('--lp', lp.toFixed(3));
                if (v <= 0.01) return;

                if (s.id === 'manifesto') {
                    const words = el.querySelectorAll<HTMLElement>('[data-w]');
                    words.forEach((w, k) => {
                        const t = (k / words.length) * 0.8;
                        w.style.opacity = String(Math.max(0.14, clamp01((lp - t) / 0.08)));
                    });
                } else if (s.id === 'proof') {
                    const e = 1 - Math.pow(1 - clamp01(lp * 1.8), 3);
                    el.querySelectorAll<HTMLElement>('[data-count]').forEach((n) => {
                        const target = parseFloat(n.dataset.count || '0');
                        const dec = parseInt(n.dataset.dec || '0', 10);
                        n.textContent = (target * e).toFixed(dec);
                    });
                } else if (s.id === 'process') {
                    el.dataset.step = String(Math.min(3, Math.floor(lp * 4)));
                }
            });
            if (stEl.current) {
                stEl.current.textContent = `${String(best + 1).padStart(2, '0')} / ${String(ST.length).padStart(2, '0')} · ${ST[best].name}`;
            }
            dotsEl.current?.querySelectorAll<HTMLElement>('i').forEach((d, i) => {
                d.dataset.on = i === best ? '1' : '0';
            });
            if (loopEl.current) loopEl.current.textContent = `${Math.round(p * 100)}%`;
        };

        const onScroll = () => {
            const max = document.documentElement.scrollHeight - window.innerHeight;
            const v = max > 0 ? clamp01(window.scrollY / max) : 0;
            state.current.progress = v;
            apply(v);
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });

        let lenis: Lenis | null = null;
        let lenisRaf = 0;
        if (!mq.matches) {
            lenis = new Lenis({ lerp: 0.085, smoothWheel: true });
            lenisRef.current = lenis;
            const loop = (time: number) => {
                lenis?.raf(time);
                lenisRaf = requestAnimationFrame(loop);
            };
            lenisRaf = requestAnimationFrame(loop);
        }

        const readLoad = () => {
            const n = performance.getEntriesByType('navigation')[0] as PerformanceNavigationTiming | undefined;
            const v = n ? Math.round(n.domContentLoadedEventEnd) : 0;
            if (v > 0 && loadEl.current) loadEl.current.textContent = `${v}ms`;
        };
        if (document.readyState === 'complete') readLoad();
        else window.addEventListener('load', () => setTimeout(readLoad, 0), { once: true });

        let frames = 0;
        let last = performance.now();
        let raf = 0;
        const tick = (now: number) => {
            frames++;
            if (now - last >= 1000) {
                if (fpsEl.current) fpsEl.current.textContent = String(Math.round((frames * 1000) / (now - last)));
                frames = 0;
                last = now;
            }
            raf = requestAnimationFrame(tick);
        };
        raf = requestAnimationFrame(tick);

        return () => {
            window.removeEventListener('scroll', onScroll);
            cancelAnimationFrame(raf);
            cancelAnimationFrame(lenisRaf);
            lenis?.destroy();
            lenisRef.current = null;
        };
    }, []);

    const first = (i: number): React.CSSProperties =>
        i === 0 ? { opacity: 1 } : { opacity: 0, visibility: 'hidden' };
    const setRef = (i: number) => (el: HTMLElement | null) => {
        stationEls.current[i] = el;
    };

    return (
        <main className="lp">
            <div className="lp-canvas" aria-hidden="true">
                <LoopScene state={state.current} />
            </div>
            <div className="lp-vignette" aria-hidden="true" />

            <header className="lp-hud">
                <a className="lp-brand" href="#top" aria-label="Loopers Lab">
                    <svg viewBox="0 0 100 100" width="22" height="22" aria-hidden="true">
                        <path d="M24 18V76H82" fill="none" stroke="#F3EBDD" strokeWidth="14" />
                        <path d="M82 76V18H24" fill="none" stroke="#F3EBDD" strokeWidth="2.5" />
                        <circle cx="82" cy="18" r="7" fill="#D4AF37" />
                    </svg>
                    loopers
                </a>
                <div className="lp-tele" role="status" aria-label="Live page telemetry">
                    <span className="lp-st-name"><b ref={stEl}>01 / 09 · HERO</b></span>
                    <span>FPS <b ref={fpsEl}>--</b></span>
                    <span>LOAD <b ref={loadEl}>--</b></span>
                    <span>LOOP <b ref={loopEl}>0%</b></span>
                </div>
            </header>

            <div className="lp-dots" ref={dotsEl} aria-hidden="true">
                {ST.map((s) => (
                    <i key={s.id} data-on={s.id === 'hero' ? '1' : '0'} />
                ))}
            </div>

            {/* 01 Hero */}
            <section className="lp-st lp-left" ref={setRef(0)} style={first(0)} id="top">
                <p className="lp-kick">Prototype 03 · Nine stations</p>
                <h1>Systems,<br />not <em>pages.</em></h1>
                <p className="lp-sub">We design, build and stay. Scroll to ride the loop.</p>
                <div className="lp-hint">Scroll ↓</div>
            </section>

            {/* 02 Manifesto: words light up as you scroll */}
            <section className="lp-st lp-left" ref={setRef(1)} style={first(1)}>
                <p className="lp-kick">Manifesto</p>
                <p className="lp-mani">
                    {MANIFESTO.map((w, i) => (
                        <span key={i} data-w style={{ opacity: 0.14 }}>{w} </span>
                    ))}
                </p>
            </section>

            {/* 03 Proof */}
            <section className="lp-st lp-left" ref={setRef(2)} style={first(2)}>
                <p className="lp-kick">Proof</p>
                <div className="lp-proof">
                    <div><b><span data-count="99.98" data-dec="2">0</span>%</b><small>Uptime, last 90 days</small></div>
                    <div><b><span data-count="0.9" data-dec="1">0</span>s</b><small>Largest contentful paint</small></div>
                    <div><b><span data-count="40" data-dec="0">0</span>+</b><small>Systems shipped</small></div>
                </div>
                <p className="lp-note">Demo figures. Replace with real numbers.</p>
            </section>

            {/* 04 Build / X-ray */}
            <section className="lp-st lp-split" ref={setRef(3)} style={first(3)}>
                <div>
                    <p className="lp-kick">01 · Build</p>
                    <h2>Move your cursor.<br />See what is <em>underneath.</em></h2>
                    <p className="lp-sub">Interface, structure, code. One layer deeper at a time.</p>
                </div>
                <XRayCard />
            </section>

            {/* 05 Services as constellations */}
            <section className="lp-st lp-split lp-svc" ref={setRef(4)} style={first(4)}>
                <div className="lp-svc-copy">
                    <p className="lp-kick">02 · Services</p>
                    <h2>Six <em>constellations.</em></h2>
                    <div className="lp-svc-panel" aria-live="polite">
                        {svc >= 0 ? (
                            <>
                                <b>{SERVICES[svc].name}</b>
                                <span>{SERVICES[svc].text}</span>
                            </>
                        ) : (
                            <span>Hover a constellation.</span>
                        )}
                    </div>
                </div>
                <svg className="lp-cs-stage" viewBox="0 0 600 400" role="group" aria-label="Services">
                    <defs>
                        <radialGradient id="csbg" cx="50%" cy="50%" r="50%">
                            <stop offset="0%" stopColor="#020108" stopOpacity=".72" />
                            <stop offset="70%" stopColor="#020108" stopOpacity=".45" />
                            <stop offset="100%" stopColor="#020108" stopOpacity="0" />
                        </radialGradient>
                    </defs>
                    <ellipse cx="300" cy="200" rx="360" ry="250" fill="url(#csbg)" />
                    {SERVICES.map((s, i) => (
                        <g
                            key={s.name}
                            className={`cs${svc === i ? ' on' : ''}`}
                            style={{ ['--i' as string]: i }}
                            transform={`translate(${s.cx} ${s.cy})`}
                            tabIndex={0}
                            onMouseEnter={() => setSvc(i)}
                            onFocus={() => setSvc(i)}
                            onMouseLeave={() => setSvc(-1)}
                            onBlur={() => setSvc(-1)}
                        >
                            <circle r="76" fill="transparent" />
                            <polyline
                                points={s.pts.map((p) => p.join(',')).join(' ')}
                                fill="none"
                                className="cs-line"
                            />
                            {s.pts.map((p, k) => (
                                <circle key={k} cx={p[0]} cy={p[1]} r={k === 0 ? 4.4 : 3.2} className="cs-star" />
                            ))}
                            <text y="62" textAnchor="middle" className="cs-label">{s.name}</text>
                        </g>
                    ))}
                </svg>
            </section>

            {/* 06 Process as orbits */}
            <section className="lp-st lp-split lp-pr" ref={setRef(5)} style={first(5)} data-step="0">
                <div className="lp-pr-copy">
                    <p className="lp-kick">03 · Process</p>
                    <h2>Four orbits.<br />One <em>loop.</em></h2>
                    <ol className="lp-pr-list">
                        {PROCESS.map((s, i) => (
                            <li key={s.t} className={`pr-i pr-i${i}`}>
                                <b>{s.t}</b>
                                <span>{s.d}</span>
                            </li>
                        ))}
                    </ol>
                </div>
                <svg className="lp-orbits" viewBox="0 0 400 400" aria-hidden="true">
                    <circle cx="200" cy="200" r="9" fill="#D4AF37" className="pr-sun" />
                    {[56, 96, 136, 176].map((r, i) => {
                        const ry = r * 0.42;
                        const path = i < 3
                            ? `M ${200 - r} 200 a ${r} ${ry} 0 1 0 ${2 * r} 0 a ${r} ${ry} 0 1 0 ${-2 * r} 0`
                            : `M ${200 - r} 200 a ${r} ${ry} 0 1 0 ${2 * r * 0.82} ${-ry * 0.55}`;
                        return (
                            <g key={r} className={`orb orb${i}`}>
                                <path d={path} fill="none" className="orb-ring" strokeDasharray={i === 3 ? '3 6' : undefined} />
                                <circle r="6" className={`pl pl${i}`}>
                                    <animateMotion dur={`${8 + i * 4}s`} repeatCount="indefinite" path={path} />
                                </circle>
                            </g>
                        );
                    })}
                </svg>
            </section>

            {/* 07 Projects as portals */}
            <section className="lp-st lp-stack" ref={setRef(6)} style={first(6)}>
                <p className="lp-kick">04 · Work</p>
                <h2>Step <em>through.</em></h2>
                <div className="lp-portals">
                    {PROJECTS.map((p) => (
                        <button key={p.n} type="button" className="portal">
                            <span className="portal-ring" />
                            <span className="portal-core" />
                            <span className="portal-n">{p.n}</span>
                            <b>{p.t}</b>
                            <small>{p.m}</small>
                        </button>
                    ))}
                </div>
                <p className="lp-note">Sample projects. Each portal opens its Showcase page.</p>
            </section>

            {/* 08 Team as stars */}
            <section className="lp-st lp-stack" ref={setRef(7)} style={first(7)}>
                <p className="lp-kick">05 · Team</p>
                <h2>The brightest <em>stars</em> are people.</h2>
                <svg className="lp-team" viewBox="0 0 620 250" role="group" aria-label="Team">
                    {TEAM.map((m, i) => (
                        <g
                            key={i}
                            transform={`translate(${m.x} ${m.y})`}
                            className={`tm${who === i ? ' on' : ''}`}
                            tabIndex={0}
                            onMouseEnter={() => setWho(i)}
                            onFocus={() => setWho(i)}
                            onMouseLeave={() => setWho(-1)}
                            onBlur={() => setWho(-1)}
                        >
                            <circle r="26" fill="transparent" />
                            <circle r="14" fill={DISC_COLOR[m.k]} opacity=".14" className="tm-halo" />
                            <circle r="4.2" fill={DISC_COLOR[m.k]} className="tm-dot" />
                            {who === i && (
                                <text y="-22" textAnchor="middle" className="tm-label">
                                    {m.role} · {DISC[m.k]}
                                </text>
                            )}
                        </g>
                    ))}
                </svg>
                <div className="lp-legend">
                    {DISC.map((d, k) => (
                        <span key={d}><i style={{ background: DISC_COLOR[k] }} />{d}</span>
                    ))}
                </div>
            </section>

            {/* 09 CTA */}
            <section className="lp-st lp-center" ref={setRef(8)} style={first(8)}>
                <p className="lp-kick">06 · Support</p>
                <h2>Stay in the <em>loop.</em></h2>
                <button
                    type="button"
                    className="lp-cta"
                    onClick={() =>
                        lenisRef.current
                            ? lenisRef.current.scrollTo(0, { duration: 3 })
                            : window.scrollTo({ top: 0, behavior: 'smooth' })
                    }
                >
                    Start a project
                </button>
                <p className="lp-sub">The end is the start.</p>
            </section>

            <div className="lp-track" aria-hidden="true" />

            <style>{`
.lp{--gold:#D4AF37;--ink:#F6F0E4;--fog:#9a90ac;--base:#0B0612;color:var(--ink);font-family:var(--font-sans,'Helvetica Neue',Arial,sans-serif);background:var(--base)}
.lp-track{height:950vh}
.lp-canvas{position:fixed;inset:0;z-index:0}
.lp-vignette{position:fixed;inset:0;z-index:1;pointer-events:none;background:linear-gradient(90deg,rgba(2,1,8,.72),rgba(2,1,8,.25) 55%,transparent 80%),radial-gradient(ellipse at 50% 50%,transparent 45%,rgba(2,1,8,.7) 100%)}
.lp-hud{position:fixed;z-index:5;top:0;left:0;right:0;display:flex;justify-content:space-between;align-items:center;padding:20px clamp(20px,4vw,56px)}
.lp-brand{display:flex;align-items:center;gap:10px;color:var(--ink);text-decoration:none;font-weight:700;letter-spacing:-.03em;font-size:18px}
.lp-tele{display:flex;gap:22px;font:400 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.12em;color:var(--fog)}
.lp-tele b{color:var(--gold);font-weight:500;margin-left:6px}
.lp-st-name b{margin-left:0}
.lp-dots{position:fixed;z-index:5;right:clamp(14px,2.2vw,34px);top:50%;transform:translateY(-50%);display:flex;flex-direction:column;gap:10px}
.lp-dots i{display:block;width:5px;height:5px;border-radius:50%;background:rgba(246,240,228,.25);transition:all .4s}
.lp-dots i[data-on="1"]{background:var(--gold);height:22px;border-radius:99px;box-shadow:0 0 14px rgba(212,175,55,.6)}
.lp-st{position:fixed;z-index:3;inset:0;display:flex;flex-direction:column;justify-content:center;padding:0 clamp(24px,7vw,120px)}
.lp-left{align-items:flex-start}
.lp-center{align-items:center;text-align:center}
.lp-stack{align-items:center;text-align:center}
.lp-split{flex-direction:row;align-items:center;justify-content:space-between;gap:48px}
.lp-kick{font:400 12px/1 ui-monospace,Menlo,monospace;letter-spacing:.3em;text-transform:uppercase;color:var(--gold);margin-bottom:28px}
.lp h1,.lp h2{text-shadow:0 2px 40px rgba(2,1,8,.8)}
.lp h1{font-weight:700;letter-spacing:-.05em;line-height:.9;font-size:clamp(52px,10vw,168px)}
.lp h2{font-weight:700;letter-spacing:-.045em;line-height:.95;font-size:clamp(36px,6vw,96px)}
.lp em{font-style:normal;color:var(--gold)}
.lp-sub{margin-top:28px;max-width:38ch;color:var(--fog);font-size:clamp(14px,1.2vw,18px);line-height:1.6}
.lp-note{margin-top:24px;font:400 11px/1.5 ui-monospace,Menlo,monospace;color:#6b5d86;letter-spacing:.06em}
.lp-hint{margin-top:56px;font:400 11px/1 ui-monospace,Menlo,monospace;letter-spacing:.3em;color:var(--fog);text-transform:uppercase}
.lp-cta{margin-top:40px;width:clamp(150px,14vw,210px);aspect-ratio:1;border-radius:50%;border:0;background:var(--gold);color:var(--base);font:700 16px/1.2 inherit;cursor:pointer;transition:transform .5s cubic-bezier(.22,1,.36,1),box-shadow .5s}
.lp-cta:hover{transform:scale(1.12);box-shadow:0 0 0 14px rgba(212,175,55,.18),0 0 90px rgba(212,175,55,.35)}
.lp-cta:focus-visible,.xr-btn:focus-visible,.lp-brand:focus-visible,.portal:focus-visible{outline:2px solid var(--gold);outline-offset:4px}
.cs:focus-visible,.tm:focus-visible{outline:none}

/* manifesto */
.lp-mani{font-weight:700;letter-spacing:-.04em;line-height:1.02;font-size:clamp(32px,5.6vw,92px);max-width:16em;text-shadow:0 2px 40px rgba(2,1,8,.8)}
.lp-mani span{transition:opacity .15s linear}

/* proof */
.lp-proof{display:flex;gap:clamp(28px,6vw,96px);flex-wrap:wrap}
.lp-proof b{display:block;font-weight:700;letter-spacing:-.05em;line-height:.9;font-size:clamp(54px,9vw,148px);color:var(--ink);font-variant-numeric:tabular-nums;text-shadow:0 2px 40px rgba(2,1,8,.8)}
.lp-proof small{display:block;margin-top:14px;font:400 12px/1.4 ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--gold)}

/* services */
.lp-svc-panel{margin-top:32px;min-height:96px;max-width:34ch;color:var(--fog);font-size:clamp(14px,1.15vw,17px);line-height:1.6}
.lp-svc-panel b{display:block;color:var(--ink);font-size:clamp(18px,1.6vw,24px);letter-spacing:-.02em;margin-bottom:8px}
.lp-cs-stage{width:min(620px,46vw);flex:none;overflow:visible}
.cs{opacity:clamp(0,calc(var(--lp,0) * 9 - var(--i) * 0.9),1);cursor:pointer;transition:filter .3s}
.cs-line{stroke:rgba(212,175,55,.6);stroke-width:1.4;transition:stroke .3s,stroke-width .3s}
.cs-star{fill:#F6F0E4;transition:fill .3s}
.cs-label{fill:#cfc6e0;font:500 12px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;transition:fill .3s}
.cs.on,.cs:hover{filter:drop-shadow(0 0 10px rgba(212,175,55,.75))}
.cs.on .cs-line,.cs:hover .cs-line{stroke:#D4AF37;stroke-width:1.8}
.cs.on .cs-star,.cs:hover .cs-star{fill:#D4AF37}
.cs.on .cs-label,.cs:hover .cs-label{fill:#F6F0E4}

/* process */
.lp-pr-list{list-style:none;margin-top:28px;display:grid;gap:14px;max-width:40ch}
.pr-i{opacity:.35;transition:opacity .4s,transform .4s;transform:translateX(0)}
.pr-i b{display:block;font-size:clamp(18px,1.7vw,26px);letter-spacing:-.02em}
.pr-i span{display:block;margin-top:4px;color:var(--fog);font-size:clamp(12px,1vw,15px);line-height:1.5}
[data-step="0"] .pr-i0,[data-step="1"] .pr-i1,[data-step="2"] .pr-i2,[data-step="3"] .pr-i3{opacity:1;transform:translateX(10px)}
.lp-orbits{width:min(520px,40vw);flex:none;overflow:visible}
.orb-ring{stroke:rgba(246,240,228,.18);stroke-width:1;transition:stroke .4s}
.pl{fill:#a98bff;transition:r .4s,fill .4s}
.pr-sun{filter:drop-shadow(0 0 16px rgba(212,175,55,.9))}
[data-step="0"] .orb0 .orb-ring,[data-step="1"] .orb1 .orb-ring,[data-step="2"] .orb2 .orb-ring,[data-step="3"] .orb3 .orb-ring{stroke:#D4AF37}
[data-step="0"] .pl0,[data-step="1"] .pl1,[data-step="2"] .pl2,[data-step="3"] .pl3{fill:#D4AF37;r:10;filter:drop-shadow(0 0 10px rgba(212,175,55,.9))}

/* projects */
.lp-portals{display:flex;gap:clamp(20px,5vw,80px);margin-top:48px;justify-content:center;flex-wrap:wrap}
.portal{position:relative;display:flex;flex-direction:column;align-items:center;gap:6px;background:none;border:0;color:var(--ink);cursor:pointer;font:inherit;transform:scale(calc(.55 + var(--lp,0) * .6));transition:transform .5s cubic-bezier(.22,1,.36,1)}
.portal:hover{transform:scale(calc(.62 + var(--lp,0) * .6))}
.portal-ring{width:clamp(110px,13vw,190px);aspect-ratio:1;border-radius:50%;border:2px solid transparent;background:linear-gradient(var(--base),var(--base)) padding-box,conic-gradient(from 0deg,#D4AF37,#5B2BB0,#3ccf9b,#D4AF37) border-box;box-shadow:0 0 60px rgba(91,43,176,.55),inset 0 0 40px rgba(212,175,55,.25);animation:spin 14s linear infinite}
.portal-core{position:absolute;top:0;left:50%;width:clamp(110px,13vw,190px);aspect-ratio:1;transform:translateX(-50%);border-radius:50%;background:radial-gradient(circle,rgba(212,175,55,.35),rgba(91,43,176,.25) 55%,transparent 70%);pointer-events:none}
.portal-n{position:absolute;top:calc(clamp(110px,13vw,190px) / 2 - 9px);font:500 13px ui-monospace,Menlo,monospace;color:var(--gold);letter-spacing:.2em}
.portal b{margin-top:14px;font-size:clamp(15px,1.4vw,22px);letter-spacing:-.02em}
.portal small{font:400 10px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--fog)}
@keyframes spin{to{transform:rotate(360deg)}}

/* team */
.lp-team{width:min(780px,86vw);margin-top:36px;overflow:visible}
.tm{cursor:pointer}
.tm-dot{transition:r .3s;filter:drop-shadow(0 0 6px currentColor)}
.tm.on .tm-dot,.tm:hover .tm-dot{r:6}
.tm.on .tm-halo,.tm:hover .tm-halo{opacity:.4;r:22}
.tm-halo{transition:all .3s}
.tm-label{fill:#F6F0E4;font:500 12px ui-monospace,Menlo,monospace;letter-spacing:.06em}
.lp-legend{display:flex;gap:24px;margin-top:16px;font:400 11px ui-monospace,Menlo,monospace;letter-spacing:.14em;text-transform:uppercase;color:var(--fog)}
.lp-legend i{display:inline-block;width:8px;height:8px;border-radius:50%;margin-right:8px}

/* X-ray lens */
.xr{--x:50%;--y:50%;--on:0;position:relative;width:min(460px,42vw);height:300px;flex:none;border-radius:14px;border:1px solid #2b2140;overflow:hidden;cursor:none;box-shadow:0 30px 80px rgba(0,0,0,.55)}
.xr-layer{position:absolute;inset:0}
.xr-ui{background:linear-gradient(160deg,#1a1030,#0f0820);padding:22px}
.xr-row{display:flex;align-items:center;gap:10px;font-size:13px;color:var(--ink)}
.xr-row i{margin-left:auto;font-style:normal;font:500 10px ui-monospace,monospace;color:#3ccf9b;border:1px solid #1f6b52;border-radius:99px;padding:3px 9px}
.xr-dot{width:8px;height:8px;border-radius:50%;background:var(--gold)}
.xr-big{font-weight:700;font-size:64px;letter-spacing:-.04em;line-height:1;margin-top:16px;color:var(--gold)}
.xr-big small{font-size:26px;margin-left:2px}
.xr-sub{font:400 11px ui-monospace,monospace;color:var(--fog);margin-top:4px}
.xr-bars{position:absolute;left:22px;bottom:70px;width:300px;height:56px;display:flex;align-items:flex-end;gap:4px}
.xr-bars span{flex:1;background:#5B2BB0;border-radius:2px}
.xr-btn{position:absolute;left:22px;bottom:22px;height:36px;padding:0 22px;border-radius:99px;border:0;background:var(--gold);color:var(--base);font:600 12px inherit;cursor:none}
.xr-wire{background:#0B0612 radial-gradient(rgba(243,235,221,.09) 1px,transparent 1.5px) 0 0/16px 16px;-webkit-mask:radial-gradient(circle 120px at var(--x) var(--y),#000 98%,transparent 100%);mask:radial-gradient(circle 120px at var(--x) var(--y),#000 98%,transparent 100%);opacity:var(--on);transition:opacity .25s}
.w-box{position:absolute;border:1px dashed #8d7ad1;border-radius:3px;display:flex;align-items:center;padding:0 8px}
.w-box em{font:400 9px ui-monospace,monospace;color:#b3a4e6}
.w-gold{border-color:var(--gold)}.w-gold em{color:var(--gold)}
.w-dim{position:absolute;font:400 9px ui-monospace,monospace;color:var(--gold)}
.xr-code{background:#08050d;-webkit-mask:radial-gradient(circle 58px at var(--x) var(--y),#000 98%,transparent 100%);mask:radial-gradient(circle 58px at var(--x) var(--y),#000 98%,transparent 100%);opacity:var(--on);transition:opacity .25s;overflow:hidden}
.xr-code pre{position:absolute;left:22px;top:22px;font:400 11px/1.6 ui-monospace,Menlo,monospace;color:#3ccf9b;white-space:pre}
.xr-ring{position:absolute;left:var(--x);top:var(--y);width:240px;height:240px;margin:-120px 0 0 -120px;border-radius:50%;border:1px solid rgba(212,175,55,.7);pointer-events:none;opacity:var(--on);transition:opacity .25s}
.xr-ring::after{content:"";position:absolute;left:50%;top:50%;width:116px;height:116px;margin:-58px 0 0 -58px;border-radius:50%;border:1px solid rgba(60,207,155,.7)}

html.lenis,html.lenis body{height:auto}.lenis.lenis-smooth{scroll-behavior:auto!important}
@media (max-width:820px){
  .lp-tele span:nth-child(3),.lp-tele span:nth-child(4){display:none}
  .lp-split{flex-direction:column;align-items:flex-start;justify-content:center;gap:20px}
  .xr{width:100%;height:270px;cursor:auto}
  .xr-big{font-size:52px}
  .xr-bars{height:40px;bottom:66px}
  .lp h2{font-size:clamp(32px,9vw,52px)}
  .lp-cs-stage{width:100%}
  .lp-orbits{width:78vw;align-self:center}
  .lp-svc-panel{min-height:70px}
  .lp-pr-list{gap:8px}
}
@media (prefers-reduced-motion:reduce){.lp-cta,.portal{transition:none}.portal-ring{animation:none}}
            `}</style>
        </main>
    );
}
