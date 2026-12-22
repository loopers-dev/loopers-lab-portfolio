import type { Metadata } from 'next';
import ShowcasePageClient from '@/components/pages/ShowcasePageClient';
import { JsonLd } from '@/components/seo/JsonLd';
import { createBreadcrumbJsonLd, createPageMetadata, createWebPageJsonLd } from '@/lib/seo';

const title = 'Showcase of Shipped Products';
const description =
    'Desktop and phone screens of the products Loopers Lab has shipped, with each product\u2019s palette and type, captured from the live sites.';

export const metadata: Metadata = createPageMetadata({
    title,
    description,
    path: '/showcase',
    keywords: ['software portfolio', 'website showcase', 'web design portfolio', 'product screenshots'],
});

const showcaseJsonLd = createWebPageJsonLd({ title, description, path: '/showcase', type: 'CollectionPage' });
const showcaseBreadcrumbJsonLd = createBreadcrumbJsonLd([
    { name: 'Home', path: '/' },
    { name: 'Showcase', path: '/showcase' },
]);

export default function ShowcasePage() {
    return (
        <>
            <JsonLd data={[showcaseJsonLd, showcaseBreadcrumbJsonLd]} />
            <ShowcasePageClient />
        </>
    );
}
