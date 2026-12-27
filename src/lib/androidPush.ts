const INSTALL_KEY = 'duribun.push.installation'
const PERMISSION_KEY = 'duribun.push.permission'

// A hint for choosing the permission UI only. The server separately verifies
// the native nonce and the signed-in browser before changing any subscription.
export const androidPushMarker = `(()=>{
    if(location.origin!=='https://duribun.vercel.app'||window!==top)return
    const m=/^#duribun-android=([a-f0-9]{64})(?:&permission=(blocked|default|granted))?$/.exec(location.hash)
    if(!m)return
    history.replaceState(history.state,'',location.pathname+location.search)
    try{
        sessionStorage.setItem('${INSTALL_KEY}',m[1])
        sessionStorage.setItem('${PERMISSION_KEY}',m[2]||'default')
    }catch{}
})()`

export const androidInstallation = () => {
    try {
        const id = sessionStorage.getItem(INSTALL_KEY)
        return id && /^[a-f0-9]{64}$/.test(id) ? id : undefined
    } catch { return undefined }
}

export const androidPermission = (): NotificationPermission => {
    try {
        const value = sessionStorage.getItem(PERMISSION_KEY)
        return value === 'blocked' ? 'denied' : value === 'granted' ? 'granted' : 'default'
    } catch { return 'default' }
}

export const markAndroidGranted = () => {
    try {
        sessionStorage.setItem(PERMISSION_KEY, 'granted')
    } catch { /* Binding is authoritative even if session storage was cleared. */ }
}
