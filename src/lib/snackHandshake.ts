// The TWA may transfer its MessagePort before React hydrates. Leave the port
// stopped until the room subscribes so a fast native hello stays in its queue.
export const snackHandshake = `(()=>{
    if(location.origin!=='https://duribun.vercel.app'||window!==top)return
    window.addEventListener('message',e=>{
        if(e.origin!==location.origin||(e.source&&e.source!==window)||e.ports.length!==1)return
        if(e.data && (typeof e.data!=='string'||!e.data.startsWith('duribun-snack-v1:ready:')))return
        window.__duribunSnack={port:e.ports[0],hello:e.data}
        window.dispatchEvent(new Event('duribun-snack'))
    })
})()`
