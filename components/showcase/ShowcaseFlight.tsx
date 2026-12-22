'use client';

import { useEffect, useRef, useState } from 'react';
import * as THREE from 'three';
import { CSS3DObject, CSS3DRenderer } from 'three/examples/jsm/renderers/CSS3DRenderer.js';
import { ArrowUpRight, X } from 'lucide-react';
import { SHOWCASE, type ShowcaseProject } from '@/lib/showcase';

/* A flight through the work. Every project is a stop on a line through a star field: the real site
   in a browser frame, the same site at phone width, and the brand board. Nothing is a picture
   until it has to be: the stop you are at loads its live iframes, the others show a still. */

const GAP = 1500; // distance between two stops
const SCALE = 0.6; // css pixels to world units for the site frames
const TAN_HALF_FOV = Math.tan(THREE.MathUtils.degToRad(20));
const MAX_LIVE = 1; // stops allowed to hold live iframes at once
const PHONE_DELAY = 2500; // the phone frame loads after the desktop one, so two heavy sites never boot together

export type FlightTarget = 'desktop' | 'phone' | 'board';

/* Where each piece sits inside a stop, and how large it is in the world. */
const LOCAL: Record<FlightTarget, { pos: [number, number, number]; size: [number, number]; yaw: number }> = {
    desktop: { pos: [-100, 20, 0], size: [1440 * SCALE, 936 * SCALE], yaw: 0 },
    phone: { pos: [400, -10, 90], size: [414 * SCALE, 868 * SCALE], yaw: 0 },
    board: { pos: [-610, 10, -90], size: [640 * 0.62, 400 * 0.62], yaw: 0.42 },
};

export interface FlightCopy {
    list: string;
    hint: string;
    exploreHint: string;
    live: string;
    phone: string;
    brand: string;
    open: string;
    back: string;
    palette: string;
}

interface Part {
    obj: CSS3DObject;
    wrap: HTMLElement;
    shield: HTMLElement;
    iframe?: HTMLIFrameElement;
}

interface Stop {
    group: THREE.Group;
    base: number; // resting yaw
    parts: Partial<Record<FlightTarget, Part>>;
    live: boolean;
    timer?: number;
}

const css = (el: HTMLElement, text: string) => {
    el.style.cssText = text;
    return el;
};
const make = <K extends keyof HTMLElementTagNameMap>(tag: K, text: string) =>
    css(document.createElement(tag), text) as HTMLElementTagNameMap[K];

const gauss = () => {
    let u = 0;
    let v = 0;
    while (u === 0) u = Math.random();
    while (v === 0) v = Math.random();
    return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};

function glowSprite() {
    const c = document.createElement('canvas');
    c.width = c.height = 64;
    const g = c.getContext('2d')!;
    const r = g.createRadialGradient(32, 32, 0, 32, 32, 32);
    r.addColorStop(0, 'rgba(255,255,255,1)');
    r.addColorStop(0.25, 'rgba(255,255,255,0.55)');
    r.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = r;
    g.fillRect(0, 0, 64, 64);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
}

function makeStars(
    count: number,
    size: number,
    zMin: number,
    zMax: number,
    place: (z: number) => [number, number, number],
    sprite: THREE.Texture,
    opacity: number,
) {
    const pos = new Float32Array(count * 3);
    const col = new Float32Array(count * 3);
    const warm = [new THREE.Color('#fff4e0'), new THREE.Color('#ffd27a'), new THREE.Color('#b9cbff'), new THREE.Color('#ffffff')];
    for (let i = 0; i < count; i++) {
        const z = zMin + Math.random() * (zMax - zMin);
        const [x, y, zz] = place(z);
        pos[i * 3] = x;
        pos[i * 3 + 1] = y;
        pos[i * 3 + 2] = zz;
        const k = Math.random();
        const c = warm[k < 0.5 ? 0 : k < 0.75 ? 1 : k < 0.9 ? 2 : 3];
        const b = 0.55 + Math.random() * 0.45;
        col[i * 3] = c.r * b;
        col[i * 3 + 1] = c.g * b;
        col[i * 3 + 2] = c.b * b;
    }
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mat = new THREE.PointsMaterial({
        size,
        map: sprite,
        vertexColors: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        sizeAttenuation: true,
    });
    return new THREE.Points(geo, mat);
}

function buildStop(p: ShowcaseProject, i: number, pick: (i: number, t: FlightTarget) => void): Stop {
    const group = new THREE.Group();
    group.position.set(0, 0, -i * GAP);
    const base = (i % 2 ? -1 : 1) * 0.12;
    group.rotation.y = base;
    const parts: Stop['parts'] = {};

    const add = (target: FlightTarget, wrap: HTMLElement, shield: HTMLElement, scale: number, iframe?: HTMLIFrameElement) => {
        const obj = new CSS3DObject(wrap);
        obj.scale.setScalar(scale);
        obj.position.set(...LOCAL[target].pos);
        obj.rotation.y = LOCAL[target].yaw;
        wrap.style.pointerEvents = 'auto';
        shield.addEventListener('click', () => pick(i, target));
        group.add(obj);
        parts[target] = { obj, wrap, shield, iframe };
    };

    const frame = (url: string | null, w: number, h: number, still: string, title: string) => {
        const screen = make('div', `position:relative;width:${w}px;height:${h}px;background:#0b0612;overflow:hidden`);
        const img = make('img', 'position:absolute;inset:0;width:100%;height:100%;object-fit:cover;object-position:top;display:block');
        img.src = still;
        img.alt = '';
        screen.append(img);
        let iframe: HTMLIFrameElement | undefined;
        if (url) {
            iframe = make('iframe', `position:absolute;inset:0;width:${w}px;height:${h}px;border:0;opacity:0;transition:opacity .6s;pointer-events:none`);
            iframe.title = title;
            iframe.dataset.url = url;
            iframe.dataset.on = '0';
            iframe.referrerPolicy = 'no-referrer';
            // No allow-top-navigation: a site cannot redirect the whole page out of its frame.
            iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin allow-forms allow-popups');
            const el = iframe;
            // The document has loaded, not necessarily painted: the still stays until the page has had a moment.
            el.addEventListener('load', () => {
                window.setTimeout(() => {
                    if (el.dataset.on === '1') el.style.opacity = '1';
                }, 1600);
            });
            screen.append(iframe);
        }
        const shield = make('div', 'position:absolute;inset:0;cursor:pointer;z-index:2');
        screen.append(shield);
        return { screen, shield, iframe };
    };

    // Desktop: a browser window.
    {
        const win = make(
            'div',
            'width:1440px;height:936px;border-radius:16px;overflow:hidden;background:#fff;box-shadow:0 0 0 1px rgba(255,255,255,.18),0 60px 140px rgba(0,0,0,.7)',
        );
        const bar = make('div', 'height:36px;background:#1b1626;display:flex;align-items:center;gap:8px;padding:0 16px');
        for (let k = 0; k < 3; k++) bar.append(make('i', 'width:11px;height:11px;border-radius:50%;background:rgba(255,255,255,.18);display:block'));
        const pill = make(
            'b',
            "margin-left:16px;width:340px;height:22px;border-radius:11px;background:rgba(255,255,255,.08);color:rgba(255,255,255,.7);font:500 12px/22px 'JetBrains Mono',ui-monospace,monospace;text-align:center;display:block",
        );
        pill.textContent = p.host;
        bar.append(pill);
        const f = frame(p.url, 1440, 900, p.desktop[0].src, `${p.name} desktop`);
        win.append(bar, f.screen);
        add('desktop', win, f.shield, SCALE, f.iframe);
    }

    // Phone: the same site at 390 wide, so it answers with its own mobile layout.
    if (p.url && p.mobile.length) {
        const body = make('div', 'width:414px;height:868px;border-radius:58px;padding:12px;background:#0c0a12;box-shadow:0 0 0 1px rgba(255,255,255,.2),0 50px 110px rgba(0,0,0,.7)');
        const inner = make('div', 'width:390px;height:844px;border-radius:46px;overflow:hidden;position:relative');
        const f = frame(p.url, 390, 844, p.mobile[0].src, `${p.name} phone`);
        inner.append(f.screen);
        body.append(inner);
        add('phone', body, f.shield, SCALE, f.iframe);
    }

    // Brand board.
    if (p.board) {
        const card = make('div', 'width:640px;height:400px;border-radius:16px;overflow:hidden;position:relative;box-shadow:0 0 0 1px rgba(255,255,255,.16),0 40px 90px rgba(0,0,0,.65)');
        const img = make('img', 'width:100%;height:100%;object-fit:cover;display:block');
        img.src = p.board;
        img.alt = '';
        const shield = make('div', 'position:absolute;inset:0;cursor:pointer;z-index:2');
        card.append(img, shield);
        add('board', card, shield, 0.62);
    }

    return { group, base, parts, live: false };
}

function setLive(stop: Stop, on: boolean) {
    stop.live = on;
    window.clearTimeout(stop.timer);
    const load = (f: HTMLIFrameElement) => {
        if (f.dataset.on === '1') return;
        f.dataset.on = '1';
        f.src = f.dataset.url as string;
    };
    const unload = (f: HTMLIFrameElement) => {
        if (f.dataset.on !== '1') return;
        f.dataset.on = '0';
        f.style.opacity = '0';
        f.src = 'about:blank';
    };
    const desktop = stop.parts.desktop?.iframe;
    const phone = stop.parts.phone?.iframe;
    if (on) {
        if (desktop) load(desktop);
        if (phone) stop.timer = window.setTimeout(() => stop.live && load(phone), PHONE_DELAY);
    } else {
        if (desktop) unload(desktop);
        if (phone) unload(phone);
    }
}

interface Props {
    copy: FlightCopy;
    descriptions: Record<string, string | undefined>;
    kinds: string[];
    onList: () => void;
}

export default function ShowcaseFlight({ copy, descriptions, kinds, onList }: Props) {
    const sectionRef = useRef<HTMLDivElement>(null);
    const hostRef = useRef<HTMLDivElement>(null);
    const api = useRef<{ enter: (i: number, t: FlightTarget) => void; exit: () => void; goto: (i: number) => void } | null>(null);
    const [active, setActive] = useState(0);
    const [explore, setExplore] = useState<{ i: number; target: FlightTarget } | null>(null);
    const N = SHOWCASE.length;

    useEffect(() => {
        const host = hostRef.current;
        const section = sectionRef.current;
        if (!host || !section) return;

        const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75));
        renderer.setClearColor(0x05030a, 1);
        renderer.domElement.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block';
        const cssr = new CSS3DRenderer();
        cssr.domElement.style.cssText = 'position:absolute;inset:0;overflow:hidden';
        host.append(renderer.domElement, cssr.domElement);

        const scene = new THREE.Scene();
        const cam = new THREE.PerspectiveCamera(40, 1, 20, 30000);
        const sprite = glowSprite();

        const zMin = -(N - 1) * GAP - 3000;
        const zMax = 3000;
        const field = makeStars(6500, 11, zMin, zMax, (z) => [gauss() * 1900, gauss() * 1150, z], sprite, 0.85);
        const bright = makeStars(700, 34, zMin, zMax, (z) => [gauss() * 1700, gauss() * 1000, z], sprite, 0.95);
        const band = makeStars(
            5200,
            15,
            zMin,
            zMax,
            (z) => [gauss() * 2500, -430 + gauss() * 130 + Math.sin(z * 0.0007) * 320, z],
            sprite,
            0.7,
        );
        scene.add(field, bright, band);

        const state = {
            t: 0,
            tt: 0,
            ex: 0,
            px: 0,
            py: 0,
            active: -1,
            explore: null as { i: number; target: FlightTarget } | null,
            last: { i: 0, target: 'desktop' as FlightTarget },
            liveOrder: [] as number[],
        };

        const stops: Stop[] = [];
        const applyInteractive = () => {
            stops.forEach((stop, i) => {
                (Object.keys(stop.parts) as FlightTarget[]).forEach((t) => {
                    const part = stop.parts[t];
                    if (!part) return;
                    const on = !!state.explore && state.explore.i === i && state.explore.target === t;
                    part.shield.style.display = on ? 'none' : 'block';
                    if (part.iframe) part.iframe.style.pointerEvents = on ? 'auto' : 'none';
                });
            });
        };

        const enter = (i: number, t: FlightTarget) => {
            if (i !== Math.round(state.t)) return;
            state.explore = { i, target: t };
            state.last = { i, target: t };
            setExplore({ i, target: t });
            document.body.style.overflow = 'hidden';
            applyInteractive();
        };
        const exit = () => {
            state.explore = null;
            setExplore(null);
            document.body.style.overflow = '';
            applyInteractive();
        };
        const goto = (i: number) => {
            const rect = section.getBoundingClientRect();
            const top = rect.top + window.scrollY;
            const span = Math.max(1, section.offsetHeight - window.innerHeight);
            window.scrollTo({ top: top + (i / Math.max(1, N - 1)) * span, behavior: 'smooth' });
        };
        api.current = { enter, exit, goto };
        const fromHash = SHOWCASE.findIndex((p) => p.id === window.location.hash.slice(1));
        if (fromHash > 0) window.setTimeout(() => goto(fromHash), 400);

        SHOWCASE.forEach((p, i) => {
            const stop = buildStop(p, i, (si, t) => enter(si, t));
            stops.push(stop);
            scene.add(stop.group);
        });
        applyInteractive();

        const accents = SHOWCASE.map((p) => new THREE.Color(p.accent));
        const white = new THREE.Color('#ffffff');
        const tint = new THREE.Color();
        const tintB = new THREE.Color();
        const bg = new THREE.Color();
        const bgBase = new THREE.Color('#05030a');
        const camPos = new THREE.Vector3();
        const camLook = new THREE.Vector3();
        const expPos = new THREE.Vector3();
        const expLook = new THREE.Vector3();

        let w = 1;
        let h = 1;
        const resize = () => {
            w = host.clientWidth || 1;
            h = host.clientHeight || 1;
            renderer.setSize(w, h, false);
            cssr.setSize(w, h);
            cam.aspect = w / h;
            cam.updateProjectionMatrix();
        };
        resize();
        const ro = new ResizeObserver(resize);
        ro.observe(host);

        const onMove = (e: PointerEvent) => {
            state.px = (e.clientX / window.innerWidth) * 2 - 1;
            state.py = (e.clientY / window.innerHeight) * 2 - 1;
        };
        window.addEventListener('pointermove', onMove, { passive: true });
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape' && state.explore) exit();
        };
        window.addEventListener('keydown', onKey);

        let inView = true;
        const io = new IntersectionObserver(([en]) => (inView = en.isIntersecting), { threshold: 0 });
        io.observe(section);

        const opacityCache = new Map<HTMLElement, number>();
        const clamp = THREE.MathUtils.clamp;
        let raf = 0;
        let prev = performance.now();

        const frameFn = (now: number) => {
            raf = requestAnimationFrame(frameFn);
            const dt = Math.min(0.05, (now - prev) / 1000);
            prev = now;
            if (!inView && !state.explore) return;

            const rect = section.getBoundingClientRect();
            const span = Math.max(1, section.offsetHeight - window.innerHeight);
            if (!state.explore) state.tt = clamp(-rect.top / span, 0, 1) * (N - 1);
            state.t += (state.tt - state.t) * (1 - Math.exp(-dt * 4.5));
            state.ex += ((state.explore ? 1 : 0) - state.ex) * (1 - Math.exp(-dt * 5));

            const a = clamp(Math.round(state.t), 0, N - 1);
            if (a !== state.active) {
                state.active = a;
                setActive(a);
                state.liveOrder = [a, ...state.liveOrder.filter((k) => k !== a)];
                setLive(stops[a], true);
                while (state.liveOrder.length > MAX_LIVE) {
                    const old = state.liveOrder.pop() as number;
                    setLive(stops[old], false);
                }
            }

            // Flight pose: a straight run down the stops, banking past each one on the way.
            const aspect = w / h;
            const dFlight = Math.max(1600 / (2 * TAN_HALF_FOV * aspect), 1150);
            const i0 = clamp(Math.floor(state.t), 0, N - 1);
            const f = state.t - i0;
            const iB = clamp(i0 + 1, 0, N - 1);
            const sm = f * f * (3 - 2 * f);
            const side = i0 % 2 ? -1 : 1;
            const bank = Math.sin(Math.PI * f) * 650 * side;
            const zc = -state.t * GAP;
            camPos.set(bank + state.px * 70, 40 + state.py * 40, zc + dFlight);
            camLook.set(state.px * 25 + bank * 0.15 - 60, -30, zc - 200 * Math.sin(Math.PI * f));

            // Explore pose: square on to the piece that was picked.
            if (state.ex > 0.001) {
                const { i, target } = state.explore ?? state.last;
                const L = LOCAL[target];
                const cz = -i * GAP + L.pos[2];
                const dW = L.size[0] / 0.86 / (2 * TAN_HALF_FOV * aspect);
                const dH = L.size[1] / 0.7 / (2 * TAN_HALF_FOV);
                expPos.set(L.pos[0], L.pos[1], cz + Math.max(dW, dH));
                expLook.set(L.pos[0], L.pos[1] - 24, cz);
                const e = state.ex * state.ex * (3 - 2 * state.ex);
                camPos.lerp(expPos, e);
                camLook.lerp(expLook, e);
            }
            cam.position.copy(camPos);
            cam.lookAt(camLook);

            // Live pages only run while the camera rests on them; in flight the still stands in and the
            // browser stops painting the hidden frames.
            const settled = Math.abs(state.t - a) < 0.07 || !!state.explore;
            const time = now / 1000;
            stops.forEach((stop, i) => {
                const show = i === a && settled;
                (['desktop', 'phone'] as const).forEach((t) => {
                    const f = stop.parts[t]?.iframe;
                    if (f && (f.style.visibility === 'hidden') === show) f.style.visibility = show ? 'visible' : 'hidden';
                });
                const dist = Math.abs(state.t - i);
                const op = clamp(1 - (dist - 0.5) * 2.4, 0, 1);
                const exploring = state.explore?.i === i || (state.ex > 0.001 && state.last.i === i);
                stop.group.rotation.y = stop.base * (exploring ? 1 - state.ex : 1);
                stop.group.position.y = Math.sin(time * 0.6 + i) * 6 * (exploring ? 1 - state.ex : 1);
                (Object.keys(stop.parts) as FlightTarget[]).forEach((t) => {
                    const part = stop.parts[t];
                    if (!part) return;
                    // A tilted piece squares up when it is the one being looked at.
                    part.obj.rotation.y = LOCAL[t].yaw * (exploring && state.last.target === t ? 1 - state.ex : 1);
                    const vis = op > 0.01;
                    if (part.obj.visible !== vis) part.obj.visible = vis;
                    const rounded = Math.round(op * 100) / 100;
                    if (opacityCache.get(part.wrap) !== rounded) {
                        opacityCache.set(part.wrap, rounded);
                        part.wrap.style.opacity = String(rounded);
                    }
                });
            });

            // The star field takes the colour of the project in front of it.
            tint.copy(accents[i0]);
            tintB.copy(accents[iB]);
            tint.lerp(tintB, sm).lerp(white, 0.45);
            (band.material as THREE.PointsMaterial).color.copy(tint);
            (bright.material as THREE.PointsMaterial).color.copy(tint).lerp(white, 0.35);
            (field.material as THREE.PointsMaterial).color.copy(white).lerp(tint, 0.18);
            bg.copy(bgBase).lerp(tint, 0.05);
            renderer.setClearColor(bg, 1);

            renderer.render(scene, cam);
            cssr.render(scene, cam);
        };
        raf = requestAnimationFrame(frameFn);

        return () => {
            cancelAnimationFrame(raf);
            ro.disconnect();
            io.disconnect();
            window.removeEventListener('pointermove', onMove);
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = '';
            stops.forEach((s) => setLive(s, false));
            [field, bright, band].forEach((pts) => {
                pts.geometry.dispose();
                (pts.material as THREE.Material).dispose();
            });
            sprite.dispose();
            renderer.dispose();
            host.replaceChildren();
            api.current = null;
        };
    }, [N]);

    const p = SHOWCASE[active];
    const has = (t: FlightTarget) => (t === 'desktop' ? true : t === 'phone' ? !!(p.url && p.mobile.length) : !!p.board);
    const targets: { t: FlightTarget; label: string }[] = [
        { t: 'desktop', label: copy.live },
        { t: 'phone', label: copy.phone },
        { t: 'board', label: copy.brand },
    ];

    return (
        <div ref={sectionRef} style={{ height: `${N * 130}vh` }} className="relative">
            <div className="sticky top-0 h-screen overflow-hidden bg-[#05030a]">
                <div ref={hostRef} className="absolute inset-0" />

                <button
                    type="button"
                    onClick={onList}
                    className="absolute right-6 top-24 z-20 rounded-full border border-white/20 bg-black/40 px-4 py-2 text-sm text-white/85 backdrop-blur transition hover:border-white/50 hover:text-white"
                >
                    {copy.list}
                </button>

                {explore && (
                    <button
                        type="button"
                        onClick={() => api.current?.exit()}
                        aria-label={copy.back}
                        className="absolute left-6 top-24 z-20 inline-flex items-center gap-2 rounded-full border border-white/25 bg-black/50 px-4 py-2 text-sm text-white backdrop-blur transition hover:bg-white/10"
                    >
                        <X className="h-4 w-4" aria-hidden="true" />
                        {copy.back}
                    </button>
                )}

                <ol className="absolute left-5 top-1/2 z-20 hidden -translate-y-1/2 flex-col gap-3 lg:flex" aria-label="Projects">
                    {SHOWCASE.map((s, i) => (
                        <li key={s.id}>
                            <button
                                type="button"
                                onClick={() => (explore ? undefined : api.current?.goto(i))}
                                aria-label={s.name}
                                aria-current={i === active}
                                className="group flex items-center gap-3"
                            >
                                <span
                                    className="h-2.5 w-2.5 rounded-full ring-1 ring-white/40 transition-transform group-hover:scale-125"
                                    style={{ background: i === active ? s.accent : 'transparent', transform: i === active ? 'scale(1.35)' : undefined }}
                                />
                                <span className="pointer-events-none text-xs text-white/0 transition group-hover:text-white/80">{s.name}</span>
                            </button>
                        </li>
                    ))}
                </ol>

                <div className={`pointer-events-none absolute inset-x-0 bottom-0 z-10 bg-gradient-to-t from-black/80 via-black/40 to-transparent px-6 pb-5 ${explore ? "pt-10" : "pt-28 pb-7"}`}>
                    <div className="mx-auto flex max-w-7xl flex-wrap items-end justify-between gap-6">
                        <div className="max-w-xl">
                            {!explore && <p className="font-mono text-xs uppercase tracking-[0.2em] text-white/55">{kinds[active]}</p>}
                            <h2 className={`font-black text-white ${explore ? 'text-xl' : 'mt-2 text-3xl sm:text-4xl'}`}>{p.name}</h2>
                            {!explore && <p className="mt-2 line-clamp-2 text-sm leading-relaxed text-white/70">{descriptions[p.id]}</p>}
                            <p className="mt-2 text-xs text-white/45">{explore ? copy.exploreHint : copy.hint}</p>
                        </div>
                        <div className="pointer-events-auto flex flex-col items-end gap-3">
                            {p.palette.length > 0 && (
                                <ul className="flex items-center gap-2" aria-label={copy.palette}>
                                    {p.palette.map((sw) => (
                                        <li key={sw.hex} title={`${sw.name} ${sw.hex}`}>
                                            <span className="block h-5 w-5 rounded-full ring-1 ring-white/30" style={{ background: sw.hex }} />
                                        </li>
                                    ))}
                                </ul>
                            )}
                            <div className="flex flex-wrap justify-end gap-2">
                                {targets
                                    .filter(({ t }) => has(t))
                                    .map(({ t, label }) => (
                                        <button
                                            key={t}
                                            type="button"
                                            onClick={() => api.current?.enter(active, t)}
                                            className={`rounded-full border px-4 py-2 text-sm transition ${
                                                explore?.i === active && explore.target === t
                                                    ? 'border-white bg-white text-black'
                                                    : 'border-white/25 bg-black/40 text-white/85 hover:border-white/60'
                                            }`}
                                        >
                                            {label}
                                        </button>
                                    ))}
                                {p.url && (
                                    <a
                                        href={p.url}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1.5 rounded-full border border-white/25 px-4 py-2 text-sm text-white/85 transition hover:border-white/60"
                                    >
                                        {copy.open}
                                        <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                    </a>
                                )}
                            </div>
                        </div>
                    </div>
                </div>
            </div>
        </div>
    );
}
