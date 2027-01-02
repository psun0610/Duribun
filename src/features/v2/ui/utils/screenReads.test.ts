import { describe,expect,it } from 'vitest'
import { createScreenReads,extraAddress } from './screenReads'

const events=[
    {id:'a',kind:5,target:'A'}, {id:'b',kind:1,target:'B'},
    {id:'r',kind:3,target:'R'}, {id:'turn',kind:2,target:'T'},
    {id:'other',kind:3,target:'S'},
]
describe('화면 이탈 시에만 읽음',()=>{
    it('진입과 필터 변경은 유지하고 진입 후 새로 생긴 이벤트는 보호한다',()=>{
        const queue=createScreenReads()
        expect(queue.sync(['wish'],events)).toEqual([])
        queue.expose('wish',['A','B'],'pick')
        const later=[...events,{id:'late',kind:5,target:'A'}]
        expect(queue.sync(['wish'],later)).toEqual([])
        queue.expose('wish',['A'],'pick')
        expect(queue.sync([],later)).toEqual(['a','b'])
        expect(queue.sync([],later)).toEqual([])
    })
    it('종을 닫으면 표시된 후기만 처리하고 뒤의 픽은 유지한다',()=>{
        const queue=createScreenReads()
        queue.sync(['wish'],events)
        queue.expose('wish',['A','B'],'pick')
        queue.sync(['wish','bell'],events)
        queue.expose('bell',['R','T'],3)
        expect(queue.sync(['wish'],events)).toEqual(['r'])
        expect(queue.sync([],events)).toEqual(['a','b'])
    })
    it('미로딩·열지 않은 화면과 새로고침은 처리하지 않는다',()=>{
        const q=createScreenReads()
        q.sync(['wish'])
        expect(q.sync([],events)).toEqual([])
        q.sync(['wish'],events)
        q.expose('wish',['A'],'pick')
        expect(createScreenReads().sync([],events)).toEqual([])
    })
    it('실패 후 재진입하면 남은 것만 다시 처리한다',()=>{
        const q=createScreenReads()
        for(const list of [events,events.slice(1)]){
            q.sync(['wish'],list)
            q.expose('wish',['A','B'],'pick')
            expect(q.sync([],list)).toEqual(list===events ? ['a','b'] : ['b'])
        }
    })
    it('같은 지역만 생략하고 구체적인 주소는 보존한다',()=>{
        expect(extraAddress(' 대구  ','대구','대구')).toBe('')
        expect(extraAddress('경기 광명시','경기','경기')).toBe('경기 광명시')
    })
})

it('acknowledges only displayed inbox events including alerts without place IDs',()=>{
    const tracker=createScreenReads()
    const initial=[...events,{id:'day',kind:6,target:null}]
    tracker.sync(['bell'],initial)
    tracker.exposeNotifications(['day','a','new'])
    expect(tracker.sync([],[...initial,{id:'new',kind:7,target:null}])).toEqual(['a','day'])
})

it('reads rendered items from the first inbox response even when the badge is stale',()=>{
    const tracker=createScreenReads()
    tracker.sync(['bell'],[])
    const first=[{id:'profile',read:false},{id:'hidden',read:false},{id:'past',read:true}]
    tracker.exposeNotifications(['profile','past'],first)
    tracker.exposeNotifications(['profile','new'],[...first,{id:'new',read:false}])
    expect(tracker.sync([],[])).toEqual(['profile'])
    expect(tracker.sync([],[])).toEqual([])
})
