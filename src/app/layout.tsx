import type { Metadata, Viewport } from 'next'
import localFont from 'next/font/local'

import { AppShell } from '@/components/AppShell'
import { JournalVitals } from '@/components/JournalVitals'
import { ThemeProvider } from '@/components/ThemeProvider'
import { androidPushMarker } from '@/lib/androidPush'
import { snackHandshake } from '@/lib/snackHandshake'
import { initializeTheme, themeStyles } from '@/lib/themes'

import '@/styles/globals.scss'
import './fonts/ranges.css'

const appFont = localFont({
    src: './fonts/ui.woff2',
    adjustFontFallback: false,
    display: 'swap',
    variable: '--font-app',
    weight: '100 900',
})

const counterFont = localFont({
    src: './fonts/counter.woff2',
    variable: '--font-counter',
    weight: '400',
    display: 'block',
    preload: true,
    adjustFontFallback: false,
})

export const viewport: Viewport = {
    colorScheme: 'only light',
}

export const metadata: Metadata = {
    title: '두리번',
    description: '둘이 다녀온 곳을 모아두는 커플 기록장',
}

type RootLayoutProps = Readonly<{
    children: React.ReactNode
}>

const RootLayout = ({ children }: RootLayoutProps) => {
    return (
        <html className={appFont.variable+' '+counterFont.variable} lang="ko" suppressHydrationWarning>
            <head>
                <style>{themeStyles}</style>
                <script dangerouslySetInnerHTML={{__html:"if(location.pathname==='/app/places'&&['me','map'].includes(history.state?.journalTab))document.documentElement.dataset.resumeTab=history.state.journalTab"}}/>
                <script dangerouslySetInnerHTML={{__html:androidPushMarker}}/>
                <script dangerouslySetInnerHTML={{__html:snackHandshake}}/>
                <script dangerouslySetInnerHTML={{__html:initializeTheme}}/>
            </head>
            <body>
                <ThemeProvider><AppShell>{children}</AppShell></ThemeProvider>
                {process.env.NODE_ENV === 'production' && <JournalVitals />}
            </body>
        </html>
    )
}

export default RootLayout
