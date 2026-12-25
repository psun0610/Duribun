import type { NextConfig } from 'next';

const nextConfig: NextConfig = {
    devIndicators: false,
    logging: { serverFunctions: false },
    experimental: { serverActions: { bodySizeLimit: '4mb' } },
};

export default nextConfig;
