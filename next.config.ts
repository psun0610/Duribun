import type { NextConfig } from 'next';

const release = process.env.NEXT_DEPLOYMENT_ID || process.env.VERCEL_DEPLOYMENT_ID || process.env.VERCEL_GIT_COMMIT_SHA
const nextConfig: NextConfig = {
    ...(release ? {deploymentId:release} : {}),
    env: {NEXT_PUBLIC_DURIBUN_RELEASE:release ?? ''},
    devIndicators: false,
    async headers() {
        // Only public artwork. Never cache authenticated photos, service
        // workers, auth callbacks or journal API responses here.
        const artwork = [
            '/start/:name*.webp', '/duri/:name*.webp', '/guide/:name*.webp',
            '/pet/:name*.svg', '/auth/:name*.svg', '/day-scenes/:name*.svg', '/maps/ux17/sido-20260201.json',
        ]
        return artwork.map(source => ({
            source,
            headers: [{key: 'Cache-Control', value: 'public, max-age=86400, stale-while-revalidate=604800'}],
        }))
    },
    logging: { serverFunctions: false },
    experimental: { serverActions: { bodySizeLimit: '4mb' } },
};

export default nextConfig;
