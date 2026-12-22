'use client';

import dynamic from 'next/dynamic';
import Image from 'next/image';
import { useCallback, useEffect, useState } from 'react';
import { ArrowUpRight, X } from 'lucide-react';
import Layout from '@/components/Layout';
import { useLanguage } from '@/context/LanguageContext';
import { translations } from '@/context/translations';
import { SHOWCASE, type ShowcaseImage } from '@/lib/showcase';

const ShowcaseFlight = dynamic(() => import('@/components/showcase/ShowcaseFlight'), { ssr: false });

const COPY = {
    en: {
        title: 'Showcase',
        lead: 'Products we shipped, shown exactly as they run.',
        sub: 'Every image is captured from the live site: desktop pages and phone screens.',
        desktop: 'Desktop',
        phone: 'Phone',
        brand: 'Brand board',
        visit: 'Open the site',
        palette: 'Palette',
        type: 'Type',
        close: 'Close',
        flight: 'Fly through',
        list: 'List view',
        hint: 'Scroll to fly to the next project. Click a frame to use the live site.',
        exploreHint: 'You are on the live site. Press Esc to go back.',
        live: 'Live site',
        phoneLabel: 'Phone',
        brandLabel: 'Brand board',
        open: 'Open the site',
        back: 'Back to flight',
    },
    vi: {
        title: 'Showcase',
        lead: 'Những sản phẩm đã ra mắt, hiển thị đúng như đang chạy.',
        sub: 'Mọi hình đều chụp từ website thật: các trang trên máy tính và màn hình điện thoại.',
        desktop: 'Máy tính',
        phone: 'Điện thoại',
        brand: 'Bảng thương hiệu',
        visit: 'Mở website',
        palette: 'Bảng màu',
        type: 'Phông chữ',
        close: 'Đóng',
        flight: 'Chế độ bay',
        list: 'Dạng danh sách',
        hint: 'Cuộn để bay tới dự án tiếp theo. Bấm vào khung để dùng trang thật.',
        exploreHint: 'Bạn đang dùng trang thật. Nhấn Esc để quay lại.',
        live: 'Trang thật',
        phoneLabel: 'Điện thoại',
        brandLabel: 'Thương hiệu',
        open: 'Mở website',
        back: 'Quay lại chuyến bay',
    },
} as const;

type Pick = { image: ShowcaseImage; alt: string } | null;

export default function ShowcasePageClient() {
    const { language } = useLanguage();
    const c = COPY[language];
    const projectsCopy = translations[language].work.projects as Record<string, { description?: string }>;
    const [open, setOpen] = useState<Pick>(null);
    // Flight needs WebGL, a wide screen and no reduced-motion preference; anything else gets the list.
    const [view, setView] = useState<'flight' | 'list' | null>(null);
    const [canFlight, setCanFlight] = useState(false);
    useEffect(() => {
        let gl = false;
        try {
            const cv = document.createElement('canvas');
            gl = !!(cv.getContext('webgl2') || cv.getContext('webgl'));
        } catch {
            gl = false;
        }
        const ok = gl && window.matchMedia('(min-width: 1024px) and (prefers-reduced-motion: no-preference)').matches;
        setCanFlight(ok);
        setView(ok ? 'flight' : 'list');
    }, []);
    const close = useCallback(() => setOpen(null), []);

    useEffect(() => {
        if (!open) return;
        const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
        window.addEventListener('keydown', onKey);
        const prev = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            window.removeEventListener('keydown', onKey);
            document.body.style.overflow = prev;
        };
    }, [open, close]);

    return (
        <Layout>
            {view === 'flight' ? (
                <ShowcaseFlight
                    copy={{
                        list: c.list,
                        hint: c.hint,
                        exploreHint: c.exploreHint,
                        live: c.live,
                        phone: c.phoneLabel,
                        brand: c.brandLabel,
                        open: c.open,
                        back: c.back,
                        palette: c.palette,
                    }}
                    descriptions={Object.fromEntries(SHOWCASE.map((p) => [p.id, projectsCopy[p.id]?.description]))}
                    kinds={SHOWCASE.map((p) => p.kind[language])}
                    onList={() => setView('list')}
                />
            ) : (
            <main className="relative pt-32 pb-24" style={{ visibility: view === null ? 'hidden' : undefined }}>
                <div className="mx-auto max-w-7xl px-6">
                    <header className="max-w-3xl">
                        <p className="font-mono text-xs uppercase tracking-[0.24em] text-white/50">{c.title}</p>
                        <h1 className="mt-4 text-4xl font-black leading-[1.05] text-white sm:text-6xl">{c.lead}</h1>
                        <p className="mt-6 max-w-xl text-lg text-white/65">{c.sub}</p>
                        {canFlight && (
                            <button
                                type="button"
                                onClick={() => setView('flight')}
                                className="mt-6 rounded-full border border-white/25 px-5 py-2 text-sm text-white/85 transition hover:border-white/60 hover:text-white"
                            >
                                {c.flight}
                            </button>
                        )}
                    </header>

                    <nav aria-label={c.title} className="mt-10 flex flex-wrap gap-2">
                        {SHOWCASE.map((p) => (
                            <a
                                key={p.id}
                                href={`#${p.id}`}
                                className="rounded-full border border-white/15 px-4 py-2 text-sm text-white/80 transition hover:border-white/40 hover:text-white"
                            >
                                {p.name}
                            </a>
                        ))}
                    </nav>

                    {SHOWCASE.map((p) => {
                        const kind = p.kind[language];
                        return (
                            <section key={p.id} id={p.id} className="scroll-mt-28 border-t border-white/10 py-16">
                                <div className="grid gap-10 lg:grid-cols-[minmax(0,21rem)_minmax(0,1fr)]">
                                    <div className="self-start lg:sticky lg:top-28">
                                        <p className="font-mono text-xs uppercase tracking-[0.2em] text-white/50">{kind}</p>
                                        <h2 className="mt-3 text-3xl font-black text-white sm:text-4xl">{p.name}</h2>
                                        <p className="mt-4 text-base leading-relaxed text-white/70">
                                            {projectsCopy[p.id]?.description}
                                        </p>
                                        {p.url && (
                                            <a
                                                href={p.url}
                                                target="_blank"
                                                rel="noopener noreferrer"
                                                className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-white underline decoration-white/30 underline-offset-4 transition hover:decoration-white"
                                            >
                                                {c.visit} · {p.host}
                                                <ArrowUpRight className="h-4 w-4" aria-hidden="true" />
                                            </a>
                                        )}
                                        {p.palette.length > 0 && (
                                            <div className="mt-8">
                                                <p className="font-mono text-xs uppercase tracking-[0.2em] text-white/50">{c.palette}</p>
                                                <ul className="mt-3 flex flex-wrap gap-3">
                                                    {p.palette.map((sw) => (
                                                        <li key={sw.hex} className="flex items-center gap-2 text-xs text-white/70">
                                                            <span
                                                                aria-hidden="true"
                                                                className="h-5 w-5 rounded-full ring-1 ring-white/25"
                                                                style={{ background: sw.hex }}
                                                            />
                                                            <span className="font-mono">{sw.hex}</span>
                                                        </li>
                                                    ))}
                                                </ul>
                                            </div>
                                        )}
                                        {p.fonts && (
                                            <div className="mt-6">
                                                <p className="font-mono text-xs uppercase tracking-[0.2em] text-white/50">{c.type}</p>
                                                <p className="mt-2 text-sm text-white/80">{p.fonts}</p>
                                            </div>
                                        )}
                                    </div>

                                    <div className="min-w-0 space-y-10">
                                        <Frame
                                            image={{ src: p.mockup, w: 1800, h: 900 }}
                                            alt={`${p.name} ${kind}`}
                                            onOpen={setOpen}
                                            className="rounded-3xl"
                                            sizes="(min-width: 1024px) 60vw, 100vw"
                                        />

                                        {p.desktop.length > 0 && (
                                            <Row label={c.desktop}>
                                                {p.desktop.map((img) => (
                                                    <Frame
                                                        key={img.src}
                                                        image={img}
                                                        alt={`${p.name} ${c.desktop}`}
                                                        onOpen={setOpen}
                                                        className="w-[82vw] shrink-0 snap-start rounded-xl sm:w-[34rem]"
                                                        sizes="(min-width: 640px) 34rem, 82vw"
                                                    />
                                                ))}
                                            </Row>
                                        )}

                                        {p.mobile.length > 0 && (
                                            <Row label={c.phone}>
                                                {p.mobile.map((img) => (
                                                    <Frame
                                                        key={img.src}
                                                        image={img}
                                                        alt={`${p.name} ${c.phone}`}
                                                        onOpen={setOpen}
                                                        className="w-44 shrink-0 snap-start rounded-[1.6rem] sm:w-52"
                                                        sizes="13rem"
                                                    />
                                                ))}
                                            </Row>
                                        )}

                                        {p.board && (
                                            <div>
                                                <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-white/50">{c.brand}</p>
                                                <Frame
                                                    image={{ src: p.board, w: 3200, h: 2000 }}
                                                    alt={`${p.name} ${c.brand}`}
                                                    onOpen={setOpen}
                                                    className="rounded-2xl"
                                                    sizes="(min-width: 1024px) 60vw, 100vw"
                                                />
                                            </div>
                                        )}
                                    </div>
                                </div>
                            </section>
                        );
                    })}
                </div>
            </main>
            )}

            {open && (
                <div
                    role="dialog"
                    aria-modal="true"
                    aria-label={open.alt}
                    className="fixed inset-0 z-[100] flex items-center justify-center bg-black/90 p-4"
                    onClick={close}
                >
                    <button
                        type="button"
                        onClick={close}
                        aria-label={c.close}
                        className="absolute right-5 top-5 rounded-full border border-white/25 p-2 text-white transition hover:bg-white/10"
                    >
                        <X className="h-5 w-5" aria-hidden="true" />
                    </button>
                    <Image
                        src={open.image.src}
                        alt={open.alt}
                        width={open.image.w}
                        height={open.image.h}
                        sizes="92vw"
                        className="max-h-[90vh] w-auto max-w-[92vw] rounded-lg object-contain"
                    />
                </div>
            )}
        </Layout>
    );
}

function Row({ label, children }: { label: string; children: React.ReactNode }) {
    return (
        <div>
            <p className="mb-3 font-mono text-xs uppercase tracking-[0.2em] text-white/50">{label}</p>
            <div className="-mx-6 flex snap-x snap-mandatory gap-4 overflow-x-auto px-6 pb-4 [scrollbar-width:thin] lg:mx-0 lg:px-0">
                {children}
            </div>
        </div>
    );
}

function Frame({
    image,
    alt,
    onOpen,
    className,
    sizes,
}: {
    image: ShowcaseImage;
    alt: string;
    onOpen: (p: Pick) => void;
    className?: string;
    sizes: string;
}) {
    return (
        <button
            type="button"
            onClick={() => onOpen({ image, alt })}
            aria-label={alt}
            className={`group relative block overflow-hidden border border-white/10 bg-white/[0.03] ${className ?? ''}`}
        >
            <Image
                src={image.src}
                alt={alt}
                width={image.w}
                height={image.h}
                sizes={sizes}
                loading="lazy"
                className="h-auto w-full transition-transform duration-500 group-hover:scale-[1.02]"
            />
        </button>
    );
}
