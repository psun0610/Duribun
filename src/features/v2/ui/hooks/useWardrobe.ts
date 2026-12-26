import { useRef, useState } from 'react'
import type { Draft, Section, WardrobeProps } from '../types/wardrobe.types'
import { costs, nextReward, required } from '../pet/const/rewards.const'
import { stageFor } from '../pet/const/pet.const'
import { collection, currentOutfit, differs } from '../utils/wardrobe.utils'

export const useWardrobe = ({session,growth}:WardrobeProps) => {
    const [section,setSection] = useState<Section>('추천')
    const [preview,setPreview] = useState<number>()
    const [draft,setDraft] = useState<Draft>()
    const [error,setError] = useState('')
    const [saved,setSaved] = useState<number>()
    const [map,setMap] = useState(false)
    const [expanded,setExpanded] = useState(false)
    const submitting = useRef(false)
    const {state,busy} = session
    const {xp,revision} = growth
    const stage = stageFor(xp)
    const viewing = preview ?? stage
    const current = currentOutfit(growth)
    const changed = !!draft && differs(draft,current)
    const {item,pose,reaction} = changed ? draft : current
    const conflict = !!draft && draft.revision!==revision && changed
    const cost = Math.max(costs[item],costs[pose])
    const locked = required(item,growth) || required(pose,growth)
    const goal = cost > xp ? '선택한 조합까지' : nextReward(growth)
    const choose = (next:Partial<Omit<Draft,'revision'>>) => {
        const proposed = {...(changed ? draft : current),...next}
        setDraft(differs(proposed,current) ? proposed : undefined)
        setError('')
        setSaved(undefined)
    }
    const reset = () => {
        setDraft(undefined)
        setPreview(undefined)
        setError('')
        setSaved(undefined)
    }
    const save = async () => {
        if (!changed || busy || conflict || locked || submitting.current) return
        submitting.current = true
        setError('')
        try {
            const result = await session.save('equip',{coupleId:state.coupleId,revision,item,pose,reaction})
            if (result.ok) {
                reset()
                setSaved(revision+1)
            } else if (result.error==='conflict') {
                setError('두리의 모습이 바뀌었어요. 다시 확인해 주세요.')
            } else setError('저장하지 못했어요. 다시 시도해 주세요.')
        } catch {
            setError('저장하지 못했어요. 다시 시도해 주세요.')
        } finally { submitting.current=false }
    }
    const toggleStages = () => {
        if (expanded) setPreview(undefined)
        setExpanded(!expanded)
    }
    return {section,setSection,viewing,setPreview,expanded,toggleStages,map,setMap,error,saved:saved===revision,
        stage,item,pose,reaction,current,changed,conflict,cost,locked,goal,choose,reset,save,items:collection(section,growth)}
}
