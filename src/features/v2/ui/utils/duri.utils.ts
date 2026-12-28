// All rectangles use viewport coordinates. The note's tail points back to the cheek.
export const speechPosition = (
    frame:DOMRect, mascot:DOMRect, note:DOMRect, obstacles:DOMRect[],
) => {
    const rightFirst = mascot.left - frame.left < frame.right - mascot.right
    const sides = rightFirst ? ['right','left'] : ['left','right']
    const y = mascot.top + mascot.height * .43 - note.height / 2
    for (const offset of [0,10,-10,18,-18]) {
        for (const side of sides) {
            const left = side==='right' ? mascot.right + 6 : mascot.left - 6 - note.width
            const top = y + offset
            const right = left + note.width
            const bottom = top + note.height
            if (left < frame.left+6 || top < frame.top+6 ||
                right > frame.right-6 || bottom > frame.bottom-6) continue
            if (obstacles.some(box=>box.left < right+6 && box.right > left-6 &&
                box.top < bottom+6 && box.bottom > top-6)) continue
            return {left:left-frame.left, top:top-frame.top, side}
        }
    }
    const x=Math.max(frame.left+6,Math.min(frame.right-note.width-6,mascot.left+(mascot.width-note.width)/2))
    const choices=[{side:'above',top:mascot.top-note.height-5},{side:'below',top:mascot.bottom+5}]
    const free=choices.filter(p=>p.top>=frame.top+6 && p.top+note.height<=frame.bottom-6)
    const slot=free.find(p=>!obstacles.some(box=>box.left<x+note.width && box.right>x &&
        box.top<p.top+note.height && box.bottom>p.top)) ?? free[0]
    if (slot) return {left:x-frame.left,top:slot.top-frame.top,side:slot.side}
}

// Points use the button's horizontal centre and top edge. Leave room for the
// map controls, the stamp at the lower left and the attribution line.
export const walkPoint=(x:number,y:number,width:number,height:number,pins:{x:number;y:number}[],spread=0)=>{
    const clamp=(n:number,min:number,max:number)=>Math.min(Math.max(n,min),max)
    const margin=38+spread
    const left=clamp(x,margin,width-margin)
    const top=clamp(y-34,46,height-90)
    const clear=(px:number,py:number)=>!(px<82 && py>height-137)
        && !(px>width-90 && py<height/2+48 && py+60>height/2-48)
        && !pins.some(p=>Math.abs(p.x-px)<53 && py<p.y+2 && py+60>p.y-51)
    const options=[{x:left,y:top}]
    for(const distance of [24,48,72,96,124,154]){
        for(const dx of [-distance,0,distance]) for(const dy of [0,distance,-distance]){
            options.push({x:clamp(left+dx,margin,width-margin),y:clamp(top+dy,46,height-90)})
        }
    }
    const distance=(p:{x:number;y:number})=>Math.hypot(p.x-left,p.y-top)
    return options.filter(p=>clear(p.x-spread,p.y) && (!spread || clear(p.x+spread,p.y)))
        .sort((a,b)=>distance(a)-distance(b))[0] ?? {x:width/2,y:height-90}
}
