import {describe,expect,it,vi} from 'vitest'

import {Together,H,W,toy,tapPet,reachesTen} from './roomEngine'
import {elect,isCommand,isFrame} from './roomChannel'

vi.mock('@/lib/supabase/browser',()=>({createBrowserSupabaseClient:vi.fn()}))

const round='0f09becc-b496-4d52-ac5a-47a108d74710'
const second='04f68a9c-c5b4-4f01-b18a-04ac76312e66'
const firstPhone={device:round,entered:123,seat:0,scene:0}
const secondPhone={device:second,entered:124,seat:1,scene:0}
const toss={...toy,type:'throw',vx:0,vy:0,tap:true,round} as const
function advance(s:Together,ms:number){
    const until=s.clock+ms
    while(s.clock<until)s.tick(s.prev+16)
}
describe('pair room shared stage',()=>{
    it('uses one device per person and only links the same scene',()=>{
        const all=[firstPhone,secondPhone]
        expect(elect(all,firstPhone)).toEqual({host:true,peer:second,duplicate:false})
        expect(elect(all.reverse(),secondPhone)).toEqual({host:false,peer:round,duplicate:false})
        const clone={...firstPhone,entered:125,device:'204d588f-ef67-4665-86fd-677846a49a44'}
        expect(elect([...all,clone],clone)).toEqual({host:true,peer:'',duplicate:true})
        expect(elect([firstPhone,{...secondPhone,scene:1}],firstPhone).peer).toEqual('')
    })
    it('declines invalid incoming commands and frames, including arbitrary coordinates',()=>{
        const s=new Together()
        expect(isCommand(toss)).toBe(true)
        expect(isCommand({...toss,round:''})).toBe(false)
        expect(isCommand({...toss,vx:Infinity})).toBe(false)
        expect(isCommand({type:'walk',x:1000,y:44})).toBe(false)
        expect(isCommand({type:'catch',xp:100})).toBe(false)
        expect(isFrame({...s.snapshot(),pets:[]})).toBe(false)
        expect(isFrame({...s.snapshot(),trip:{phase:'joining'}})).toBe(false)
        expect(isFrame(JSON.parse(JSON.stringify(s.snapshot())))).toBe(true)
    })
    it('supports solo walks, accepts at the door and cancels without changing scenes',()=>{
        const s=new Together()
        s.both=true
        s.act(1,{type:'invite'})
        advance(s,1450);expect(s.trip?.phase).toBe('waiting')
        s.act(1,{type:'accept'});expect(s.trip?.phase).toBe('waiting')
        s.act(0,{type:'cancel'})
        advance(s,1100);expect(s.trip).toBe(null);expect(s.river).toBe(false)
        s.act(1,{type:'invite'});advance(s,1450);s.act(0,{type:'accept'})
        advance(s,2750);expect(s.river).toBe(true)
        const only=new Together()
        only.act(0,{type:'invite'});advance(only,2700);expect(only.river).toBe(true)
    })
    it.each([0,1])('only tapping the partner starts a greeting together for seat %i',seat=>{
        const s=new Together()
        s.both=true
        s.river=true
        const peer=s.pets[1-seat]
        s.act(seat,{type:'walk',x:peer.x,y:peer.y})
        advance(s,1400)
        expect(s.pets[seat].x).toBe(peer.x)
        expect(s.bond).toBeUndefined()
        s.act(seat,{type:tapPet(seat,seat)})
        advance(s,100)
        expect(s.pets[seat].motion).toBe('happy')
        expect(peer.motion).toBe('idle')
        expect(s.bond).toBeUndefined()
        s.act(seat,{type:tapPet(seat,1-seat)})
        advance(s,750)
        expect(s.snapshot().bond).toMatch(/hug|kiss/)
    })
    it('cancels stale invitation and hands on exit; no repeated contact',()=>{
        const s=new Together()
        s.both=true
        s.act(0,{type:'invite'});advance(s,1550)
        s.disconnect(1);expect(s.trip).toBe(null)
        s.both=true
        s.act(0,{type:'pet'});s.act(1,{type:'pet'});advance(s,150)
        expect(s.twoHands).toBe(true)
        s.disconnect(1);advance(s,50);expect(s.twoHands).toBe(false)
        s.act(0,{type:'release'});s.act(0,{type:'hug'});advance(s,950)
        expect(s.contact).toBeGreaterThan(0)
        advance(s,1800);expect(s.bond).toBeUndefined()
    })
    it('does not pull a pet from its snack; a second person may walk or rub',()=>{
        const s=new Together()
        s.both=true
        const start=s.pets[0].x
        s.act(0,{type:'feed',meal:'cookie',x:82,y:650})
        s.act(1,{type:'walk',x:W-51,y:H*.58})
        advance(s,680)
        expect(s.pets[0].motion).toBe('eat')
        expect(s.pets[0].x).toBe(start)
        expect(s.pets[1].y).toBeGreaterThanOrEqual(H*.595)
        expect(s.snapshot().snacks[0]?.kind).toBe('cookie')
        advance(s,2700)
        expect(s.snapshot().snacks).toEqual([null,null])
    })
    it.each([false,true])('celebrates once per shared rally, outside = %s',outside=>{
        const s=new Together()
        s.river=outside
        s.both=true
        s.act(0,toss)
        advance(s,100)
        expect(s.playing(1)).toBe(true)
        let celebrated=''
        const hits:number[]=[]
        for(let n=0;n<1200&&s.combo<12;n++){
            if(s.target!=null)s.act(0,{type:'aim',x:s.target})
            s.tick(s.prev+16)
            const frame=s.snapshot()
            if(frame.ball&&reachesTen(frame,celebrated)){
                hits.push(frame.combo)
                celebrated=frame.ball.round
            }
        }
        expect(s.combo).toEqual(12)
        expect(hits).toEqual([10])
        s.act(0,{type:'leave',round})
        s.act(1,{...toss,round:second})
        expect(reachesTen({...s.snapshot(),combo:10},celebrated)).toBe(true)
    })
    it('one ball under simultaneous tosses, shared heading, exit and continuous play',()=>{
        const s=new Together()
        s.both=true
        s.act(1,{type:'hold'});s.act(0,toss)
        expect(s.ball).toBe(null)
        s.act(1,toss);s.act(0,{...toss,round:second});advance(s,100)
        expect(s.ball?.owner).toBe(1)
        expect(s.playing(0)).toBe(true)
        let hits=0
        for(let n=0;n<1200&&s.combo<11;n++){
            if(s.target!=null)s.act(1,{type:'aim',x:s.target})
            s.tick(s.prev+16)
            if(s.combo!==hits){expect(s.combo).toBe(++hits);expect(isFrame(s.snapshot())).toBe(true)}
        }
        expect(hits).toBe(11)
        expect(s.snapshot().ball?.eligible).toBe(true)
        s.disconnect(0)
        expect(s.ball?.joined).toBe(false)
        s.both=true
        advance(s,50)
        expect(s.snapshot().ball?.joined).toBe(true)
        expect(s.snapshot().ball?.eligible).toBe(false)
        s.disconnect(0);expect(s.ball?.joined).toBe(false)
        s.disconnect(1);expect(s.ball).toBe(null)
        expect(s.combo).toBe(0)
    })
    it('auto-joins mid-game and lets either player end the shared rally, but ignores stale exits',()=>{
        const s=new Together()
        s.act(0,toss)
        advance(s,120)
        expect(s.playing(1)).toBe(false)
        s.both=true
        advance(s,64)
        expect(s.playing(1)).toBe(true)
        s.act(1,{type:'leave',round:second})
        expect(s.ball?.round).toEqual(round)
        s.act(1,{type:'leave',round})
        expect(s.ball).toBe(null)
        expect(s.playing(0)).toBeFalsy()
    })
    it('stays in place in reduced motion until explicit input and follows the leader',()=>{
        const s=new Together()
        s.reduced=true
        const x=s.pets[0].x
        advance(s,7000);expect(s.pets[0].x).toBe(x)
        s.act(1,{type:'walk',x:338,y:540})
        advance(s,1300)
        expect(s.pets[1].x).toBe(338)
        expect(s.pets[0].x).toBeGreaterThan(x)
        s.rest(true);expect(s.pets.every(a=>a.motion==='sleep')).toBe(true)
        s.act(0,toss);expect(s.ball).toBe(null)
    })
})
