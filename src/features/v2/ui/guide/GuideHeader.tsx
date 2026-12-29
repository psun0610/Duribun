import { Button } from '@/components/ui/Button'
import { ChevronLeft } from 'lucide-react'

import { BrandMark } from '@/components/BrandMark'
import s from './Guide.module.scss'

export function GuideHeader({step, back, skip, busy}: {
    step: number; back?: () => void; skip?: () => void; busy: boolean
}) {
    return <div className={s.top}>
        {back ? <Button variant="neutral" type="button" onClick={back} disabled={busy}>
            <ChevronLeft size={19}/>이전</Button> : <strong><BrandMark/>두리번</strong>}
        <span role="img" aria-label={`4단계 중 ${step}번째`}>
            {[1,2,3,4].map(n => <i key={n} data-current={n === step}/>)}
        </span>
        {skip && <Button variant="neutral" type="button" onClick={skip} disabled={busy}>홈으로</Button>}
    </div>
}
