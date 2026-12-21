'use client';

import { useEffect, useRef, useState } from 'react';
import dynamic from 'next/dynamic';

const Scene3D = dynamic(() => import('./Scene3D'), { ssr: false });

const STAGES = ['Discover', 'Design', 'Build', 'Deliver'];
const FRAMES = ['/home/academix.jpg', '/home/nclake.jpg', '/home/selecttech.jpg'];

export default function Preview3D() {
    const progress = useRef(0);
    const pointer = useRef({ x: 0, y: 0 });
    const [station, setStation] = useState(0);
    const [ringNode, setRingNode] = useState<number | null>(null);
    const [frame, setFrame] = useState<number | null>(null);
    const wrap = useRef<HTMLDivElement>(null);

    useEffect(() => {
        const onScroll = () => {
            const el = wrap.current;
            if (!el) return;
            const total = el.offsetHeight - window.innerHeight;
            const p = Math.min(1, Math.max(0, -el.getBoundingClientRect().top / total));
            progress.current = p;
            setStation(p < 0.34 ? 0 : p < 0.67 ? 1 : 2);
        };
        const onMove = (e: PointerEvent) => {
            pointer.current = {
                x: (e.clientX / window.innerWidth - 0.5) * 2,
                y: -(e.clientY / window.innerHeight - 0.5) * 2,
            };
        };
        onScroll();
        window.addEventListener('scroll', onScroll, { passive: true });
        window.addEventListener('pointermove', onMove);
        return () => {
            window.removeEventListener('scroll', onScroll);
            window.removeEventListener('pointermove', onMove);
        };
    }, []);

    return (
        <div ref={wrap} style={{ height: '320vh', position: 'relative', background: '#050407' }}>
            <div style={{ position: 'sticky', top: 0, height: '100vh', overflow: 'hidden' }}>
                <div style={{ position: 'absolute', inset: 0 }}>
                    <Scene3D
                        progress={progress}
                        pointer={pointer}
                        onRingNode={setRingNode}
                        ringActive={ringNode}
                        onFrame={setFrame}
                        images={FRAMES}
                    />
                </div>

                <div
                    style={{
                        position: 'absolute',
                        left: 48,
                        bottom: 48,
                        maxWidth: 420,
                        color: '#f3ebdd',
                        fontFamily: 'var(--font-inter), system-ui, sans-serif',
                        pointerEvents: 'none',
                    }}
                >
                    {station === 0 && (
                        <>
                            <h1 style={{ fontSize: 44, lineHeight: 1.08, fontWeight: 600, margin: 0 }}>Software built to last.</h1>
                            <p style={{ marginTop: 16, fontSize: 16, opacity: 0.78 }}>Scroll to travel the stream.</p>
                        </>
                    )}
                    {station === 1 && (
                        <>
                            <h2 style={{ fontSize: 36, lineHeight: 1.1, fontWeight: 600, margin: 0 }}>Drag the ring.</h2>
                            <p style={{ marginTop: 16, fontSize: 16, opacity: 0.78 }}>
                                {ringNode === null ? 'Hover a node to see the stage.' : STAGES[ringNode]}
                            </p>
                        </>
                    )}
                    {station === 2 && (
                        <>
                            <h2 style={{ fontSize: 36, lineHeight: 1.1, fontWeight: 600, margin: 0 }}>Selected work.</h2>
                            <p style={{ marginTop: 16, fontSize: 16, opacity: 0.78 }}>
                                {frame === null ? 'Hover a frame to bring it closer.' : ['Academix', 'NC Lake', 'SelectTech'][frame]}
                            </p>
                        </>
                    )}
                </div>

                <div
                    style={{
                        position: 'absolute',
                        right: 48,
                        bottom: 24,
                        fontSize: 12,
                        color: 'rgba(243,235,221,0.55)',
                        fontFamily: 'var(--font-inter), system-ui, sans-serif',
                    }}
                >
                    Milky Way photograph: ESO/A. Santerne, CC BY 4.0
                </div>
            </div>
        </div>
    );
}
