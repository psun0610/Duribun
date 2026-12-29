import { randomUUID } from 'node:crypto'
import { NextResponse, type NextRequest } from 'next/server'
import { flowCookieName } from './oauthReturn'

// Android registers this exact HTTPS callback. Only the initiating WebView
// has the PKCE verifier. An external tab must not consume the code there.
export function androidAuthReturn(request: NextRequest, site: string, code: string) {
    const agent = request.headers.get('user-agent') ?? ''
    if (site !== 'https://duribun.vercel.app' || request.nextUrl.origin !== site ||
        !/\bAndroid\b/i.test(agent) || /\bwv\b/i.test(agent) ||
        request.nextUrl.pathname !== '/auth/callback' || request.nextUrl.search !== '?code=' + code ||
        !/^[a-zA-Z0-9_-]{16,128}$/.test(code) ||
        request.cookies.has(flowCookieName) ||
        request.cookies.getAll().some(({ name }) => /-code-verifier(?:\.\d+)?$/.test(name))) {
        return null
    }

    // Pin both the origin and package. Never forward a caller-provided URL,
    // session cookie, or next destination into an Android intent.
    const intent = 'intent://duribun.vercel.app/auth/callback?code=' + code +
        '#Intent;scheme=https;package=app.duribun.preview;end'
    const nonce = randomUUID()
    return new NextResponse(`<!doctype html>
<html lang="ko">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="only light">
<title>두리번으로 돌아가기</title>
<style nonce="${nonce}">
html { color-scheme: only light; background: white; color: #1a1a1a; font: 16px system-ui }
body { margin: 0; min-height: 100svh; display: grid; place-items: center; text-align: center }
main { padding: 24px; line-height: 1.6; word-break: keep-all }
a { display: inline-block; background: #bd245a; color: white; padding: 14px 24px;
    border-radius: 32px; font-weight: 700; text-decoration: none }
</style>
<main>
<p>로그인을 시작한 두리번 앱에서 계속해 주세요.</p>
<a id="back" rel="noreferrer" href="${intent}">두리번 앱으로 돌아가기</a>
<p>앱이 열리지 않으면 처음 로그인한 화면에서 다시 시도해 주세요.</p>
</main>
<script nonce="${nonce}">
history.replaceState(null, '', '/auth/callback');
location.replace(document.getElementById('back').href);
</script>
</html>`, {
        headers: {
            'Content-Type': 'text/html; charset=utf-8',
            'Cache-Control': 'private, no-store',
            'Referrer-Policy': 'no-referrer',
            'X-Robots-Tag': 'noindex, nofollow',
            'Content-Security-Policy': "default-src 'none'; base-uri 'none'; frame-ancestors 'none'; " +
                `style-src 'nonce-${nonce}'; script-src 'nonce-${nonce}'`,
        },
    })
}
