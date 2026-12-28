/** Room-local pixels, seconds, +y down. A launch has no DOM or animation clock. */
type Throw = {
    x:number; y:number; vx:number; vy:number; w:number; h:number
    size:number; petX:number; petY:number; tap:boolean
}
type Point = { x:number; y:number }
type Player = { px:number; py:number; face:'left'|'right'; pose:'idle'|'walk'|'jump'|'happy'; jump:number }
type Sample = Point & Player & { angle:number; hits:number; done:boolean; targetX:number; missed:boolean; guest?:Player }

const clamp = (x:number, lo:number, hi:number) => Math.max(lo, Math.min(hi,x))
const between = (a:number,b:number,t:number) => a+(b-a)*t


export function launch({x,y,vx,vy,w,h,size,petX,petY,tap}:Throw) {
    const radius=.06*w, home={x:.84*w,y:.73*h}
    const gravity=1.68*h, top=Math.min(.12*h,Math.max(radius,y))
    const start=tap ? home : {x:clamp(x,radius,w-radius),y:clamp(y,radius,h-radius)}
    const floor=Math.max(home.y,start.y)
    const lane=.64*h
    const lift=.165*size, contact=lane-.74*size-.91*radius-lift
    const edge=.47*size
    const rise=.144, land=.175

    // Reflect the horizontal coordinate over each room-width interval, even
    // when a frame skips a complete arc. The ceiling absorbs part of the kick.
    function arc(origin:Point,dx:number,dy:number) {
        const span=w-2*radius
        const d=dy*dy-2*gravity*(origin.y-top)
        const ceiling=dy<0 && d>0 ? (dy+Math.sqrt(d))/-gravity : Infinity
        const down=Number.isFinite(ceiling) ? Math.sqrt(d)*.55 : 0
        const at=(t:number):Point=>{
            const u=((origin.x-radius+dx*t)%(2*span)+2*span)%(2*span)
            const dt=t-ceiling
            return {
                x:w-radius-Math.abs(span-u),
                y:dt>0 ? top+down*dt+.5*gravity*dt*dt : origin.y+dy*t+.5*gravity*t*t,
            }
        }
        const crosses=(level:number)=>{
            const bounced=Number.isFinite(ceiling)
            const v=bounced?down:dy
            const q=v*v+2*gravity*(level-(bounced?top:origin.y))
            return q<0 ? Infinity : (bounced?ceiling:0)+(Math.sqrt(q)-v)/gravity
        }
        return {at,crosses}
    }

    // A tap is an accessible, reliably catchable toss. Swipes retain their
    // launch vector; only implausibly high pointer velocities are limited.
    if(tap) {
        vy=-Math.sqrt(2*gravity*(home.y-.22*h))
        const target=clamp(petX,edge,w-edge)
        vx=(target-home.x)/arc(start,0,vy).crosses(contact)
    } else {
        const scale=Math.max(1,Math.abs(vx)/(2.25*w),Math.abs(vy)/(1.96*h))
        vx/=scale
        vy/=scale
    }
    let path=arc(start,vx,vy), born=0, when=0, hits=0, end=Infinity, elapsed=0
    let angle=0, lastX=start.x, landing=start, targetX=0, canHit=false, missed=false
    function runner(x:number,y:number){return {x,y,goal:x,face:'right' as Player['face'],jumpAt:-10}}
    const team=[runner(petX,petY)]
    function join(x:number,y:number){if(!missed&&team.length===1)team.push(runner(x,y))}
    function leave(){team.length=1}
    function aim(x:number,slot=0){
        if(!missed&&team[slot]&&Number.isFinite(x))team[slot].goal=clamp(x,edge,w-edge)
    }
    // Both players share the ball's clock. Only the closest head can return it.
    function project(){
        const down=path.crosses(contact)
        canHit=Number.isFinite(down)&&down>.19
        when=born+(canHit?down:path.crosses(floor))
        targetX=path.at(when-born).x
    }
    project()
    function move(dt:number){
        for(const a of team){
            const dx=a.goal-a.x
            if(Math.abs(dx)>2)a.face=dx<0?'left':'right'
            a.x+=Math.sign(dx)*Math.min(Math.abs(dx),w*1.48*dt)
            a.y+=Math.sign(lane-a.y)*Math.min(Math.abs(lane-a.y),h*.99*dt)
        }
    }
    function closest(){
        return team.reduce((a,b)=>Math.hypot(b.x-targetX,b.y-lane)<Math.hypot(a.x-targetX,a.y-lane)?b:a)
    }
    function pose(a:ReturnType<typeof runner>,t:number):Player{
        const dt=t-a.jumpAt,remaining=when-t
        let jump=dt>=0&&dt<land?lift*(1-(dt/land)**2):0
        if(canHit&&!missed&&remaining>=0&&remaining<rise&&closest()===a&&Math.abs(targetX-a.x)<.58*size)
            jump=lift*(1-(remaining/rise)**2)
        const walking=Math.abs(a.x-a.goal)+Math.abs(a.y-lane)>1
        return {px:a.x,py:a.y,face:a.face,pose:jump>0?'jump':walking?'walk':'idle',jump}
    }
    function sample(seconds:number):Sample{
        const t=Math.max(elapsed,seconds)
        while(!missed&&t>=when){
            move(Math.max(0,when-elapsed));elapsed=when
            const a=closest(), off=(targetX-a.x)/size
            if(!canHit||Math.abs(off)>.52||Math.abs(a.y-lane)>.12*size){
                missed=true
                end=born+path.crosses(floor)
                landing=path.at(end-born)
                break
            }
            a.jumpAt=when;hits++
            const origin={x:targetX,y:contact}
            // Aim by glancing the ball off the side of the head. Vary the bounce
            // and keep returns within reach on both narrow and wide screens.
            const duration=Math.max(1.04,1.29-.018*hits)
            const sign=Math.abs(off)>.17?Math.sign(off):(targetX>w*.5?-1:1)
            let delta=w*(sign*[.22,.34,.255,.395,.28][hits%5]+.17*off)
            if(targetX+delta<edge||targetX+delta>w-edge)delta*=-1
            const dest=clamp(targetX+delta,edge,w-edge)
            path=arc(origin,(dest-targetX)/duration,-.5*gravity*duration)
            born=when
            project()
        }
        move(Math.max(0,t-elapsed));elapsed=t
        let point=path.at(t-born)
        if(t>=end){
            const u=clamp((t-end)/.58,0,1),q=u<.6?u/.6:(u-.6)/.4
            point={x:between(landing.x,home.x,1-(1-u)**2),
                y:between(floor,home.y,u)-4*q*(1-q)*(u<.6?.065:.023)*h}
        }
        angle+=(point.x-lastX)/radius;lastX=point.x
        return {...point,...pose(team[0],t),guest:team[1]?pose(team[1],t):undefined,angle,hits,
            targetX:missed?NaN:targetX,missed,done:t>=end+.58}
    }
    return {sample,aim,join,leave,duration:Infinity}
}
