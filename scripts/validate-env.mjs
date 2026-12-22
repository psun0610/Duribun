import fs from 'node:fs';
import path from 'node:path';

const envFile = process.argv[2] ?? '.env.local';
const envPath = path.resolve(process.cwd(), envFile);

const required = [
    'NEXT_PUBLIC_SUPABASE_URL',
    'NEXT_PUBLIC_SUPABASE_ANON_KEY',
    'SUPABASE_SERVICE_ROLE_KEY',
    'NEXT_PUBLIC_SITE_URL',
    'KAKAO_REST_API_KEY',
    'CRON_SECRET',
];

const parseDotEnv = contents => {
    const values = new Map();

    for (const rawLine of contents.split(/\r?\n/)) {
        const line = rawLine.trim();

        if (!line || line.startsWith('#')) {
            continue;
        }

        const separator = line.indexOf('=');

        if (separator === -1) {
            continue;
        }

        const key = line.slice(0, separator).trim();
        let value = line.slice(separator + 1).trim();

        if (
            (value.startsWith('"') && value.endsWith('"')) ||
            (value.startsWith("'") && value.endsWith("'"))
        ) {
            value = value.slice(1, -1);
        }

        values.set(key, value);
    }

    return values;
};

if (envFile !== '--runtime' && !fs.existsSync(envPath)) {
    console.error(`Missing environment file: ${envPath}`);
    console.error(
        'Create it from .env.example and fill provider credentials before starting the app.'
    );
    process.exit(1);
}

const values = envFile === '--runtime'
    ? new Map(Object.entries(process.env))
    : parseDotEnv(fs.readFileSync(envPath, 'utf8'));
const missing = required.filter(key => !values.get(key)?.trim());

if (missing.length > 0) {
    console.error('Missing required provider environment variables:');
    for (const key of missing) {
        console.error(`- ${key}`);
    }
    console.error(
        'Fill these values in your local env file before starting the app.'
    );
    process.exit(1);
}

const invalid = [];
const validOrigin = value => {
    try {
        const url = new URL(value);
        const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
        return (url.protocol === 'https:' || (local && url.protocol === 'http:')) &&
            !url.username && !url.password && url.pathname === '/' && !url.search && !url.hash;
    } catch {
        return false;
    }
};

for (const key of ['NEXT_PUBLIC_SITE_URL', 'NEXT_PUBLIC_SUPABASE_URL']) {
    if (!validOrigin(values.get(key))) invalid.push(key);
}
for (const key of ['KAKAO_REQUEST_ACCOUNT_EMAIL', 'DURIBUN_TEST_EMAIL_LOGIN']) {
    const value = values.get(key);
    if (value && !['true', 'false'].includes(value)) invalid.push(key);
}
const endpoint = values.get('KAKAO_LOCAL_API_BASE_URL');
if (endpoint && !/^https:\/\/dapi\.kakao\.com\/?$/.test(endpoint)) invalid.push('KAKAO_LOCAL_API_BASE_URL');
if (values.get('VERCEL_ENV') === 'production' && values.get('DURIBUN_TEST_EMAIL_LOGIN') === 'true') {
    invalid.push('DURIBUN_TEST_EMAIL_LOGIN');
}
if (invalid.length) {
    console.error('Invalid provider configuration:', invalid.join(', '));
    process.exit(1);
}
console.log('Required v2 configuration is present. OAuth callbacks and external services still require verification.');
