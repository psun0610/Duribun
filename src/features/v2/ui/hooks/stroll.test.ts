import { describe, expect, it, vi, afterEach } from 'vitest'
import { footfall, stroll } from './stroll'

describe('두리 네 발 산책',()=>{
    it('발을 딛는 동안 발의 가로 좌표를 고정한다',()=>{
        for (const stride of [44,-44,18]) {
            const planted=[0,.1,.2,.3,.4,.5].map(t=>t*stride+footfall(t,stride,0).x)
            planted.forEach(x=>expect(x).toBeCloseTo(stride*.25))
        }
    })
    it('앞뒤 네 발이 서로 다른 때에 들리고 두 발 이상이 지면에 남는다',()=>{
        const phases=[.75,.53,.25,.03]
        const poses=Array.from({length:100},(_,i)=>phases.map(p=>footfall(i/100,46,p)))
        const peaks=phases.map((_,j)=>poses.findIndex(p=>p[j].lift>.9999))
        expect(new Set(peaks).size).toBe(4)
        for(const pose of poses) expect(pose.filter(p=>p.lift<.00001).length).toBeGreaterThanOrEqual(2)
    })
})

describe('찹쌀떡 이동',()=>{
    afterEach(()=>vi.unstubAllGlobals())
    const route=(species:string)=>{
        vi.stubGlobal('getComputedStyle',()=>({getPropertyValue:(key:string)=>key==='--ease-stroll'?'linear':key==='--motion-walk-max'?'6600ms':'510ms'}))
        const el={
            clientWidth:65,
            querySelector:()=>({getAttribute:(key:string)=>key==='data-stage' ? '2' : species}),
            animate:(frames:Keyframe[],options:KeyframeAnimationOptions)=>({frames,options}),
        }
        return stroll(el as unknown as HTMLButtonElement,{x:20,y:100},{x:157,y:100}) as unknown as {
            frames:{left:string}[]; options:KeyframeAnimationOptions
        }
    }
    it('고양이와 같은 경로와 속도로 중간에 멈추지 않고 움직인다',()=>{
        const bun=route('mochi')
        expect(bun).toEqual(route('cat'))
        expect(bun.options.duration).toBeGreaterThan(0)
        const xs=bun.frames.map(frame=>parseFloat(frame.left))
        expect(xs.length).toBeGreaterThan(2)
        expect(xs.slice(1).every((x,i)=>x>xs[i])).toBe(true)
    })
})
