import type { Metadata } from 'next';
import LoopPrototype from '@/components/prototype/LoopPrototype';

export const metadata: Metadata = {
    title: 'The Loop · Prototype',
    robots: { index: false, follow: false },
};

export default function PrototypePage() {
    return <LoopPrototype />;
}
