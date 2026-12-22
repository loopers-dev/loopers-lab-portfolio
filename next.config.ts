import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    async redirects() {
        return [
            { source: '/showcase', destination: '/work', permanent: true },
            { source: '/showcase/:path*', destination: '/work', permanent: true },
        ];
    },
    allowedDevOrigins: ['127.0.0.1'],
    images: {
        remotePatterns: [
            {
                protocol: 'https',
                hostname: 'res.cloudinary.com',
                pathname: '/**',
            },
        ],
    },
};

export default nextConfig;
