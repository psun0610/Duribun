import { readdirSync, readFileSync } from 'node:fs'
import { join } from 'node:path'
import { describe, expect, it } from 'vitest'

function files(dir:string):string[] {
    return readdirSync(dir,{withFileTypes:true}).flatMap(f=>{
        const file=join(dir,f.name)
        if(f.isDirectory())return files(file)
        return /\.(scss|css|tsx)$/.test(file) && !file.includes('.test.') ? [file.replaceAll('\\','/')] : []
    })
}
const read=(file:string)=>readFileSync(file,'utf8')
const src=files('src')
const root='src/components/ui/Skeleton/'
const ui='src/features/v2/ui/'
const forbiddenPaint=/(?:background(?:-color)?|opacity|animation(?:-name)?|filter|mask|box-shadow)\s*:/
function violations(file:string,body:string) {
    if(file.startsWith(root))return false
    if(/\.(css|scss)$/.test(file)) {
        if(file!=='src/styles/globals.scss' && /--skeleton-fill/.test(body))return true
        if(/@keyframes\s+\w*(?:shimmer|skeleton|waitForCount)/i.test(body))return true
        return [...body.matchAll(/([^{}]+)\{([^{}]*)\}/g)].some(([,selector,rules])=>
            /\[data-(?:bone|skeleton)|\.[\w-]*(?:skeleton|shimmer|pendingRow|pairPlaceholder)/i.test(selector.replaceAll(':not(:has([data-bone]))','')) && forbiddenPaint.test(rules))
    }
    return /data-bone\s*=|<\w+[^>]*\bclassName=\{[^}]*\.(?:fakeSkeleton|shimmer|skeleton\w*)\}/i.test(body) ||
        /<(?:Bone|Skeleton)\b[^>]*\bstyle=/.test(body)
}
describe('로딩 자리표시 공통 규칙',()=>{
    it('테마와 무관하게 같은 불투명 바탕에만 공통 빛 효과를 더한다',()=>{
        expect(read('src/styles/globals.scss').match(/--skeleton-fill\s*:[^;]+/g)).toEqual(['--skeleton-fill: #F6F5F7'])
        const css=read(root+'Skeleton.module.scss')
        expect(css.match(/background(?:-color)?:[^;]+/g)).toEqual(['background:var(--skeleton-fill)'])
        expect(css.match(/opacity[^;]+/g)).toEqual(['opacity:1'])
        expect(css).toMatch(/@media \(prefers-reduced-motion:no-preference\)\s*\{[^]*?&::after\s*\{[^}]*animation:shimmer/)
        expect(css.match(/background-image:/g)).toHaveLength(1)
        expect(css).toContain('overflow:clip')
        expect(css).toContain('@keyframes shimmer')
        expect(read(ui+'Skeleton.module.scss')).not.toMatch(forbiddenPaint)
    })
    it('모든 소스 경로에서 별도 색상·효과·임시 구현을 거부한다',()=>{
        expect(src.filter(file=>violations(file,read(file)))).toEqual([])
        expect(violations('x.scss','.customSkeleton{background:red}')).toBe(true)
        expect(violations('x.scss','[data-bone]{opacity:.6}')).toBe(true)
        expect(violations('x.scss','button:has([data-bone]){opacity:.6}')).toBe(true)
        expect(violations('x.scss','button:not(:has([data-bone])){opacity:.6}')).toBe(false)
        expect(violations('x.tsx','<span className={s.fakeSkeleton}/>')).toBe(true)
    })
    it('인증·첫 화면·시트·경로별 로딩도 공통 모양을 조합한다',()=>{
        for(const name of ['Skeleton','JournalLoading','PageLoading','reports/HomeSummary','social/ReviewScope']){
            const body=read(ui+name+'.tsx')
            expect(body).toContain('@/components/ui/Skeleton')
            expect(body).not.toMatch(/<i(?:\s|\/)/)
        }
        expect(read('src/features/auth/components/EntrySkeleton.tsx')).toContain('ui/Skeleton')
        expect(read('src/app/app/loading.tsx')).toContain('JournalLoading')
        expect(read(ui+'SkeletonImage.tsx')).toContain('<Skeleton variant="image"')
    })
})
