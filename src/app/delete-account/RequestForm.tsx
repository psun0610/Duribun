'use client'
import {useActionState} from 'react'
import {Input} from '@/components/ui/Field'
import {Button} from '@/components/ui/Button'
import {cancelDeletion,submitDeletion} from './actions'

export function RequestForm({account,subject,request}:{account:string;subject:string;request?:{receipt:string;processing:boolean}}){
    const [cancel,undo,working]=useActionState(async()=>request ? cancelDeletion(subject,request.receipt) : '','')
    const [result,action,pending]=useActionState(submitDeletion.bind(null,subject),'')
    if(request)return <section>
        <h2>{request.processing?'삭제를 진행하고 있어요':'탈퇴 요청을 접수했어요'}</h2>
        <p>{account} · <time dateTime={request.receipt}>{new Date(request.receipt).toLocaleString('ko-KR',{timeZone:'Asia/Seoul',dateStyle:'long',timeStyle:'short'})}</time> (한국 시간)</p>
        <p role="status">{request.processing?'처리가 시작되어 취소할 수 없어요. 완료되면 이메일로 알려 드려요.':'아직 삭제되지 않았어요. 처리를 시작하기 전까지 취소할 수 있어요.'}</p>
        {!request.processing && <form action={undo}>
            {cancel && cancel!=='cancelled' && <p role="alert">{cancel}</p>}
            <Button type="submit" disabled={working} isLoading={working}>탈퇴 요청 취소하기</Button>
        </form>}
    </section>
    if(cancel==='cancelled')return <section>
        <p role="status">탈퇴 요청을 취소했어요. 계정과 기록은 그대로예요.</p>
        <Button type="button" onClick={()=>window.location.reload()}>확인</Button>
    </section>
    if(result==='received')return <p role="status">탈퇴 요청을 접수했어요. 아직 삭제가 완료되지 않았어요.</p>
    return <form action={action}>
        <h2>{account}</h2>
        <label><Input type="checkbox" name="confirm" required/>계정과 내 기록이 삭제되면 복구할 수 없음을 확인했어요.</label>
        {result && <p role="alert">{result}</p>}
        <Button type="submit" disabled={pending} isLoading={pending}>회원 탈퇴 요청하기</Button>
    </form>
}
