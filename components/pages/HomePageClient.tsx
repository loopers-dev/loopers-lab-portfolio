'use client';

import Layout from '@/components/Layout';
import HomeExperience from '@/components/home/HomeExperience';

export function HomePageClient() {
    return (
        <div className="force-dark">
            <Layout showFooter={false}>
                <HomeExperience />
            </Layout>
        </div>
    );
}
