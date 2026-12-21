'use client';

import { LoadingProvider } from '@/context/LoadingContext';
import { ThemeProvider } from '@/context/ThemeContext';
import { LanguageProvider } from '@/context/LanguageContext';
// import SplitReveal from '@/components/SplitReveal';

export default function ClientProviders({ children }: { children: React.ReactNode }) {
    return (
        <LanguageProvider>
            <LoadingProvider>
                <ThemeProvider>
                    {/* <SplitReveal> */}
                    {children}
                    {/* </SplitReveal> */}
                </ThemeProvider>
            </LoadingProvider>
        </LanguageProvider>
    );
}

