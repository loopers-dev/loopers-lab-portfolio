import type { Metadata } from 'next';
import Preview3D from '@/components/preview3d/Preview3D';

export const metadata: Metadata = { title: '3D preview', robots: { index: false, follow: false } };

export default function ThreeDPreview() {
    return <Preview3D />;
}
