import { createContext, useEffect, useRef, useState } from 'react'
import type { Place } from '../../types'
import type { Session } from '../types/ui.types'
import { saveReviewDraft, type ReviewJob } from '../utils/saveReviewDraft'
import { message, unavailable } from '../utils/journal.utils'
import type { initialRubrics } from '../utils/writer.utils'

interface Submission extends ReviewJob {
    form: {
        comment:string
        choice:Place['category']
        drafts:ReturnType<typeof initialRubrics>
        consents:Record<string,boolean>
    }
}
type Transfer = {job:Submission;error?:string;conflict?:boolean}
export const ReviewTransfer = createContext<ReturnType<typeof useReviewTransfer> | null>(null)

export function useReviewTransfer(session:Session, close:()=>void, open:(id:string)=>void) {
    const [transfer,setTransfer] = useState<Transfer>()
    const [resume,setResume] = useState<Submission>()
    const [suggestion,setSuggestion] = useState<{place:Place;date:string}>()
    const mounted = useRef(false)
    const running = useRef(false)
    useEffect(()=>{
        mounted.current=true
        return ()=>{mounted.current=false}
    },[])
    useEffect(()=>{
        if (!transfer) return
        const warn=(e:BeforeUnloadEvent)=>{ e.preventDefault(); e.returnValue=true }
        window.addEventListener('beforeunload',warn)
        return ()=>window.removeEventListener('beforeunload',warn)
    },[transfer])

    const start = (job:Submission) => {
        if (running.current || session.busy) return
        running.current=true
        job.isActive=()=>mounted.current
        setResume(undefined)
        setTransfer({job})
        close()
        const run = async () => {
            const background:Session = {...session,save:(action,input,file)=>session.save(action,input,file,true)}
            const result = await saveReviewDraft(background,job).catch(unavailable)
            if (!mounted.current) return
            running.current=false
            if (!result.ok) {
                setTransfer({job,error:message(result),conflict:result.error==='conflict'})
                return
            }
            setTransfer(undefined)
            const date = [...job.pending,...(job.retained ?? [])].map(item=>item.capturedOn)
                .filter((v):v is string=>!!v).sort()[0]
            if (!date || (job.place.date && job.place.date<=date)) return
            const latest = await session.api.run('detail',{id:job.place.id}).catch(unavailable)
            const place = latest.place
            if (mounted.current && place && place.kind==='visited' && (!place.date || date<place.date)) {
                setSuggestion({date,place})
            }
        }
        void run()
    }
    const edit = () => {
        if (!transfer?.error || running.current) return
        const {job}=transfer
        setResume(job)
        setTransfer(undefined)
        open(job.place.id)
    }
    return {transfer,start,edit,resume,clearResume:()=>setResume(undefined),
        suggestion,clearSuggestion:()=>setSuggestion(undefined)}
}
