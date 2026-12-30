import { readdirSync, readFileSync } from 'node:fs'
import { join, relative, sep } from 'node:path'
import { describe, expect, it } from 'vitest'

const root = join(process.cwd(),'src')
const code = (name:string)=>readFileSync(join(root,name),'utf8')
const components = readdirSync(root,{recursive:true,encoding:'utf8'})
    .filter(name=>name.endsWith('.tsx')&&!name.endsWith('.test.tsx'))
    .map(name=>relative(root,join(root,name)).split(sep).join('/'))

describe('공통 바텀시트 사용 규칙',()=>{
    it('새 대화상자는 먼저 공통 시트와 구분해 검토한다',()=>{
        // Explicit exceptions are full-screen, centered, or blocking surfaces, never sheets.
        const allowed = new Set([
            'components/ui/BottomSheet/BottomSheet.tsx',
            'features/v2/ui/GrowthMoment.tsx', 'features/v2/ui/Journal.tsx', 'features/v2/ui/PhotoPreview.tsx',
            'features/v2/ui/SaveProgress.tsx', 'features/v2/ui/pairBooks/PairBooks.tsx',
            'features/v2/ui/pairRoom/PairRoom.tsx',
            'features/place/components/PlaceRegistrationPanel/PlaceRegistrationPanel.tsx',
            'features/review/components/ReviewWriterPanel/ReviewWriterPanel.tsx',
        ])
        for (const file of components) {
            const source = code(file)
            expect(source.match(/<Modal\b/g),file).toBeNull()
            if (!allowed.has(file)) expect(source.match(/<dialog\b|role=["']dialog["']/g),file).toBeNull()
            if (/<BottomSheet\b/.test(source)) expect(source,file).toContain("from '@/components/ui/BottomSheet'")
        }
    })
    it('일기장과 액자 편집은 다른 표면을 사용하고 추가 및 등록은 하단에 유지한다',()=>{
        const books = code('features/v2/ui/pairBooks/PairBooks.tsx')
        expect(books).toContain('<BottomSheet title="우리 사진"')
        expect(books).toContain('className="openBook"')
        expect(code('features/v2/ui/Register.tsx')).toContain('<BottomSheet placement="bottom"')
        const journal = code('features/v2/ui/Journal.tsx')
        expect(journal).toContain('<BottomSheet placement="bottom" title="어디에 남길까요?"')
        expect(journal).toContain('<Register session={session}')
        expect(journal).not.toContain('<Skeleton variant="register"')
    })
})
