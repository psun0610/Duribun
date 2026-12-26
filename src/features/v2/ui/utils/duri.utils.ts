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
}
