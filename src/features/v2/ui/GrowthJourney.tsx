import { useState, type ReactNode } from 'react'
import { Ban, Check, Hand, Heart, LockKeyhole } from 'lucide-react'
import type { Session } from './types/ui.types'
import { Modal } from './Modal'
import { OrnamentIcon, PetArt } from './pet/PetArt'
import { animals, ornaments, stageFor, stages, type Ornament, type Pose } from './pet/const/pet.const'
import { activities, costs, nextReward, poses, required, type Growth } from './pet/const/rewards.const'
import styles from './Journal.module.scss'
import s from './GrowthJourney.module.scss'

interface Props {
    session: Session
    close: () => void
    visits: number
    children?: ReactNode
}

interface Draft {
    item: Ornament
    pose: Pose
    revision: number
}

function Activity({growth}: {growth:Growth}) {
    const {weekly,recent} = growth
    return <details className={s.history}>
        <summary>경험치 모으기</summary>
        <div className={s.rows}>
            <b>이번 주</b><small>월요일 시작</small>
            <span>방문 XP {weekly.visits}/3</span><span>+20, +2, +2 XP</span>
            <span>새 장소 등록 {Number(weekly.registered)}/1</span><span>+2 XP</span>
            <span>둘이 쓴 후기 {Number(weekly.reviewed)}/1</span><span>+4 XP</span>
            <span>지도 간식 {Number(weekly.snacked)}/1</span><span>+2 XP</span>
        </div>
        <p>방문은 계속 기록할 수 있어요. 같은 날 같은 장소는 한 번만 세요. 2주 연속 방문하면 1 XP, 3주째부터는 매주 2 XP가 더 쌓여요.</p>
        <p>첫 방문 뒤 한 주 이상 쉬면 다음 방문 때 쉰 주마다 12 XP씩 최대 36 XP를 받아요.</p>
        {!!recent.length && <>
            <h3>최근 받은 경험치</h3>
            <ul>{recent.map(({kind,xp,week},i)=>
                <li key={week+kind+i}><span>{activities[kind] ?? '경험치'}</span>
                    <small>{week.replaceAll('-','. ')} 주간</small><b>+{xp} XP</b>
                </li>)}</ul>
        </>}
    </details>
}

function Wardrobe({session,growth,visits}:Pick<Props,'session'|'visits'> & {growth:Growth}) {
    const [preview,setPreview] = useState<number>()
    const [draft,setDraft] = useState<Draft>()
    const [error,setError] = useState('')
    const [saved,setSaved] = useState(false)
    const {state,busy} = session
    const pet = state.pair?.pet
    const name = pet?.accepted ? pet.name : '두리'
    const species = pet?.accepted ? pet.species : 'hamster'
    const {xp,revision} = growth
    const stage = stageFor(xp)
    const viewing = preview ?? stage
    const {item,pose} = draft ?? growth
    const changed = item!==growth.item || pose!==growth.pose
    const conflict = !!draft && draft.revision!==revision && changed
    const cost = Math.max(costs[item],costs[pose])
    const locked = cost > xp ? cost+' XP' : required(item,growth)
    const goal = cost > xp ? '선택한 조합까지 '+(cost-xp)+' XP'
        : locked ? '첫 방문에 체리 핀을 받아요' : nextReward(growth)
    const choose = (next:Partial<Draft>) => {
        setDraft({item,pose,revision:draft?.revision ?? revision,...next})
        setError('')
        setSaved(false)
    }
    const reset = () => {
        setDraft(undefined)
        setPreview(undefined)
        setError('')
        setSaved(false)
    }
    const save = async () => {
        if (!changed || busy || conflict || locked) return
        setError('')
        const result = await session.save('equip',{coupleId:state.coupleId,revision,item,pose})
        if (result.ok) {
            setDraft(undefined)
            setPreview(undefined)
            setSaved(true)
        } else if (result.error==='conflict') {
            setError('두리의 모습이 바뀌었어요. 다시 확인해 주세요.')
        } else setError('저장하지 못했어요. 다시 시도해 주세요.')
    }
    const choice = (id:Ornament|Pose,label:string,icon:ReactNode,selected:boolean,onClick:()=>void) => {
        const condition = required(id,growth)
        return <button type="button" key={id} disabled={busy} aria-pressed={selected} onClick={onClick}>
            {selected && <Check className={s.check} size={15} strokeWidth={3} aria-hidden/>}
            {icon}
            <span>{label}</span>
            {condition && <small><LockKeyhole size={12} aria-hidden/>{condition}</small>}
        </button>
    }
    return <div className={s.wardrobe}>
        <div className={s.heading}>
            <b>{name}</b><span>{stage}단계</span>
            <strong>{xp.toLocaleString('ko-KR')} XP</strong>
        </div>
        <div className={s.meadow}>
            <div key={viewing+item+pose} className={s.figure} role="img"
                aria-label={[animals[species].label,viewing+'단계',ornaments[item].label,poses[pose]].join(', ')}>
                <PetArt species={species} count={stages[viewing-1]} item={item} pose={pose} jump/>
            </div>
            {(changed || viewing!==stage || !pet?.accepted) && <span>미리보기</span>}
        </div>
        <div className={s.progress}>
            <span>{goal}</span><small>방문 {visits}곳</small>
        </div>
        <progress aria-label="두리의 성장" max={360} value={Math.min(xp,360)}/>
        <div role="group" className={s.stages} aria-label="성장 미리보기">
            {stages.map((value,i)=><button type="button" key={value} aria-pressed={viewing===i+1}
                aria-current={stage===i+1?'step':undefined} onClick={()=>setPreview(i+1)}>
                {i+1}단계<small>{value} XP</small>
            </button>)}
        </div>
        <h3>소품</h3>
        <div className={s.choices} role="group" aria-label="소품">
            {(Object.keys(ornaments) as Ornament[]).map(id=>choice(id,ornaments[id].label,
                id==='none' ? <Ban size={22} aria-hidden/> : <OrnamentIcon item={id}/>,
                id===item,()=>choose({item:id})))}
        </div>
        <h3>포즈</h3>
        <div className={s.poses} role="group" aria-label="포즈">
            {(Object.keys(poses) as Pose[]).map(id=>choice(id,poses[id],
                id==='none' ? null : id==='wave' ? <Hand size={18} aria-hidden/> : <Heart size={18} aria-hidden/>,
                id===pose,()=>choose({pose:id})))}
        </div>
        <div className={s.footer}>
            {conflict && !busy ? <p role="alert">두리가 달라졌어요. 최신 모습으로 다시 골라 주세요.</p> :
                error ? <p role="alert">{error}</p> : saved && <p role="status">둘의 두리에 저장했어요.</p>}
            {(changed || viewing!==stage) && <button type="button" disabled={busy} onClick={reset}>
                {conflict ? '최신 모습 보기' : '원래대로'}
            </button>}
            {!conflict && <button type="button" className={styles.primary} disabled={!changed || !!locked || busy} onClick={save}>
                {busy ? '저장 중…' : locked ? locked+'에 열려요' : changed ? '우리 두리에 적용' :
                    growth.item==='none' && growth.pose==='none' ? '기본 모습' : '착용 중'}
            </button>}
        </div>
    </div>
}

export function GrowthJourney({session,close,visits,children}:Props) {
    const {growth} = session.state
    return <Modal title="두리의 성장 여행" close={close} busy={session.busy}>
        {growth ? <>
            <Wardrobe session={session} growth={growth} visits={visits}/>
            <Activity growth={growth}/>
        </> : <>
            <p role="alert">두리의 모습을 불러오지 못했어요.</p>
            <button type="button" onClick={session.refresh}>다시 불러오기</button>
        </>}
        {children}
    </Modal>
}
