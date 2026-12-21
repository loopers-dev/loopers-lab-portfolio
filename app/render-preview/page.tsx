import type { Metadata } from 'next';

export const metadata: Metadata = { title: 'Render preview', robots: { index: false, follow: false } };

const shots = [
  { src: '/home/render/hero-galaxy.jpg', label: 'Hero: dải ngân hà' },
  { src: '/home/render/process-loop.jpg', label: 'Quy trình: vòng đồng' },
  { src: '/home/render/work-frames.jpg', label: 'Dự án: khung ảnh' },
];

export default function RenderPreview() {
  return (
    <main style={{ background: '#0A0A0B', minHeight: '100vh', padding: '24px', display: 'grid', gap: '32px' }}>
      {shots.map((s) => (
        <figure key={s.src} style={{ margin: 0 }}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={s.src} alt={s.label} style={{ width: '100%', height: 'auto', display: 'block' }} />
        </figure>
      ))}
    </main>
  );
}
