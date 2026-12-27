// Built with the document. Never read a session, query the DB or expose a token.
export const dynamic = 'force-static'
export function GET() {
    return new Response(process.env.NEXT_PUBLIC_DURIBUN_RELEASE ?? '', {
        headers:{'Content-Type':'text/plain; charset=utf-8','Cache-Control':'public, max-age=0, must-revalidate'},
    })
}
