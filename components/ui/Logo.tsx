'use client';

import React from 'react';

interface LogoProps {
    className?: string;
    onClick?: (e: React.MouseEvent) => void;
    showText?: boolean;
}

/*
 * The mark: a heavy L (the build), a hairline that closes it into a loop
 * (the support that continues after launch) and one brass node (the handoff).
 * Ink follows the text colour, so it works on dark and light.
 */
export function Logo({ className = '', onClick, showText = true }: LogoProps) {
    return (
        <div
            className={`flex items-center gap-2.5 ${className}`}
            onClick={onClick}
            style={onClick ? { cursor: 'pointer' } : undefined}
        >
            <svg
                xmlns="http://www.w3.org/2000/svg"
                viewBox="0 0 100 100"
                className="h-full w-auto flex-shrink-0"
                role="img"
                aria-label="Loopers Lab"
            >
                <path d="M24 18V76H82" fill="none" stroke="currentColor" strokeWidth="14" className="text-foreground" />
                <path d="M82 76V18H24" fill="none" stroke="currentColor" strokeWidth="2.5" className="text-foreground" />
                <circle cx="82" cy="18" r="7.5" style={{ fill: 'var(--accent-primary)' }} />
            </svg>
            {showText && (
                <div className="text-xl sm:text-2xl md:text-[28px] font-semibold tracking-tight whitespace-nowrap text-foreground flex items-center leading-none" style={{ fontFamily: 'var(--font-display), var(--font-inter), sans-serif' }}>
                    Loopers&nbsp;<span style={{ backgroundImage: 'linear-gradient(100deg, #FFD24A 0%, #FFF0A0 38%, #F7C62B 68%, #E8A912 100%)', WebkitBackgroundClip: 'text', backgroundClip: 'text', color: 'transparent' }}>Lab</span>
                </div>
            )}
        </div>
    );
}

export default Logo;
