import type { Metadata } from 'next';
import ShowcasePageClient from '@/components/pages/ShowcasePageClient';
import { JsonLd } from '@/components/seo/JsonLd';
import { createBreadcrumbJsonLd, createPageMetadata, createWebPageJsonLd } from '@/lib/seo';

const title = 'Selected Work: Products We Shipped';
const description =
    'Desktop and phone screens of the products Loopers Lab has shipped, with each product\u2019s palette and type, captured from the live sites.';

export const metadata: Metadata = createPageMetadata({
    title,
    description,
    path: '/work',
    keywords: [
        'software portfolio',
        'case studies',
        'website showcase',
        'web design portfolio',
        'product screenshots',
    ],
});

const workJsonLd = createWebPageJsonLd({ title, description, path: '/work', type: 'CollectionPage' });
const workBreadcrumbJsonLd = createBreadcrumbJsonLd([
    { name: 'Home', path: '/' },
    { name: 'Work', path: '/work' },
]);

export default function WorkPage() {
    return (
        <>
            <JsonLd data={[workJsonLd, workBreadcrumbJsonLd]} />
            <ShowcasePageClient />
        </>
    );
}
