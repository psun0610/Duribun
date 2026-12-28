import { describe, expect, it } from 'vitest'
import { pairInput } from './pairBooksInput'
import { specialDay } from './ui/pairBooks/utils/specialDay'

const id='10000000-0000-4000-8000-000000000001'
const photo='10000000-0000-4000-8000-000000000002'
const base={id,base:null}
describe('두 사람의 그림일기와 추억',()=>{
    it('빈 글과 지우개뿐인 그림은 저장하지 않는다',()=>{
        const entry={body:'\n ',sky:2,lines:[{pen:-1,pts:[[1,2,1]]}]}
        expect(pairInput('diary',{id,entry})).toBeNull()
        entry.lines[0].pen=3
        expect(pairInput('diary',{id,entry})).toEqual({id,entry})
    })
    it('두 사람의 날짜와 작성자는 서버에서 정한다',()=>{
        const entry={body:'있잖아\n오늘은 눈이 왔어 ☃️',sky:3,lines:[]}
        const received=pairInput('diary',{id,actor:photo,entry:{...entry,date:'1999-02-02',owner:1}})
        expect(received).toEqual({id,entry})
        expect(pairInput('diary',{id,entry:{...entry,sky:4}})).toBeNull()
        expect(pairInput('diary',{id,entry:{...entry,body:'가'.repeat(1001)}})).toBeNull()
    })
    it('하늘 편지의 점은 유지하고 범위를 벗어난 획은 거부한다',()=>{
        const data={...base,entry:[[[13,77,0]]]}
        expect(pairInput('letter',data)).toEqual(data)
        expect(pairInput('letter',{...base,entry:[[[100,241,0]]]})).toBeNull()
        expect(pairInput('letter',{...base,entry:[[]]})).toBeNull()
        expect(pairInput('letter',{...base,entry:[Array(24001).fill([0,1,0])]})).toBeNull()
    })
    it('8개 액자 모양과 사진 위치를 검사하며 임의 저장 경로를 받지 않는다',()=>{
        const entry={scale:1,x:0,y:0,ratio:1,frame:0}
        for(let frame=0;frame<8;frame++){
            const data={...base,entry:{...entry,frame},photo}
            expect(pairInput('frame',{...data,path:'other/photo'})).toEqual(data)
        }
        expect(pairInput('frame',{...base,entry:{...entry,frame:8},photo})).toBeNull()
        expect(pairInput('frame',{...base,entry:{...entry,x:.5},photo})).toBeNull()
        expect(pairInput('frame',{...base,entry,photo:'invalid'})).toBeNull()
        expect(pairInput('frame',{...base,entry,photo:null})).toEqual({...base,entry:{},photo:null})
    })
    it('기념일과 100일을 구분하고 같은 날은 생일이 우선이다',()=>{
        expect(specialDay('2027-04-10',null,null,'2027-01-01')?.kind).toBe('couple')
        expect(specialDay('2027-04-11',null,null,'2027-01-01')).toBeNull()
        expect(specialDay('2027-05-10',null,'05-10','2026-05-10')).toEqual({kind:'birthday',i:1})
        expect(specialDay('2027-02-28','02-29')?.kind).toBe('birthday')
        expect(specialDay('2028-02-28','02-29')).toBeNull()
        expect(specialDay('2028-02-29',null,null,'2024-02-29')?.kind).toBe('couple')
        expect(specialDay('2027-01-01',null,null,'2027-01-01')).toBeNull()
    })
})
