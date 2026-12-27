import { createPrivateKey, sign } from 'node:crypto'

const TOKEN_URL = 'https://oauth2.googleapis.com/token'
const SCOPE = 'https://www.googleapis.com/auth/firebase.messaging'
const encode = (value: object) => Buffer.from(JSON.stringify(value)).toString('base64url')
const UUID = /^[a-f\d]{8}-(?:[a-f\d]{4}-){3}[a-f\d]{12}$/i
const config = () => {
    const project = process.env.PUSH_FCM_PROJECT_ID?.trim()
    const email = process.env.PUSH_FCM_CLIENT_EMAIL?.trim()
    const pem = process.env.PUSH_FCM_PRIVATE_KEY?.trim().replace(/\\n/g,'\n')
    if (!project || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(project) ||
        !email || !/^[\w.-]+@[\w.-]+\.gserviceaccount\.com$/.test(email) || !pem) return
    try {
        const key = createPrivateKey(pem)
        if (key.asymmetricKeyType === 'rsa') return {project,email,key}
    } catch { return }
}

export const fcmReady = () => Boolean(config())

type Config = NonNullable<ReturnType<typeof config>>
type Credential = {token:string; until:number}
let cached: {email:string; project:string; value:Promise<Credential>} | undefined

// Google service account OAuth assertion. Never put credentials or device tokens in URLs or logs.
const authorize = async ({email,key}:Config):Promise<Credential> => {
    const now = Math.floor(Date.now()/1000)
    const jwt = encode({alg:'RS256',typ:'JWT'})+'.'+encode({iss:email,scope:SCOPE,aud:TOKEN_URL,iat:now,exp:now+3600})
    const assertion = jwt+'.'+sign('RSA-SHA256',Buffer.from(jwt),key).toString('base64url')
    const response = await fetch(TOKEN_URL,{
        method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(5000),
        body:new URLSearchParams({grant_type:'urn:ietf:params:oauth:grant-type:jwt-bearer',assertion}),
    })
    if (!response.ok) throw new Error('FCM authorization unavailable')
    const data = await response.json()
    if (typeof data.access_token !== 'string' || !data.access_token || !Number.isFinite(data.expires_in))
        throw new Error('FCM authorization invalid')
    return {token:data.access_token,until:Date.now()+Math.min(3600,data.expires_in)*1000-60000}
}

const access = async (opts: Config):Promise<string> => {
    const last = cached
    if (last && last.email === opts.email && last.project === opts.project) {
        const current = await last.value
        if (current.until > Date.now()) return current.token
        if (cached !== last) return access(opts)
    }
    const value = authorize(opts)
    cached = {email:opts.email,project:opts.project,value}
    try { return (await value).token }
    catch (error) {
        if (cached?.value === value) cached = undefined
        throw error
    }
}

// Only opaque identifiers travel through FCM. The device retrieves the current,
// authorized notification body from the application server before posting it.
export const sendNativePush = async (token:string,id:string,device:string,kind:number):Promise<'sent'|'expired'|'failed'> => {
    const opts = config()
    if (!opts || !UUID.test(id) || !UUID.test(device) || !/^[\w:.-]{20,4096}$/.test(token) ||
        ![1,2,3,5,6,7].includes(kind)) return 'failed'
    try {
        const bearer = await access(opts)
        const response = await fetch('https://fcm.googleapis.com/v1/projects/'+opts.project+'/messages:send',{
            method:'POST',cache:'no-store',redirect:'error',signal:AbortSignal.timeout(7000),
            headers:{Authorization:'Bearer '+bearer,'Content-Type':'application/json'},
            body:JSON.stringify({message:{token,data:{id,device},android:{
                priority:'HIGH',ttl:kind===7?'3600s':'300s',restricted_package_name:'app.duribun.preview',
            }}}),
        })
        if (response.status === 401) cached = undefined
        const result = await response.json()
        if (response.ok && typeof result?.name === 'string' && result.name) return 'sent'
        if (response.status === 404 && Array.isArray(result?.error?.details) &&
            result.error.details.some((d:Record<string,unknown>)=>d?.errorCode === 'UNREGISTERED' &&
                d['@type'] === 'type.googleapis.com/google.firebase.fcm.v1.FcmError')) return 'expired'
    } catch { return 'failed' }
    return 'failed'
}
