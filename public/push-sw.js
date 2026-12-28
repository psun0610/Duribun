// No cached pages or credentials. Resolve an opaque delivery with the active session.
self.addEventListener('install', event => event.waitUntil(self.skipWaiting()))
self.addEventListener('activate', event => event.waitUntil(self.clients.claim()))
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i

async function show(data) {
    const {id, device} = data
    if (!uuid.test(id) || !uuid.test(device) || Notification.permission !== 'granted') return
    const subscription = await self.registration.pushManager.getSubscription()
    if (!subscription) return
    const result = await fetch('/api/push', {
        method:'POST', credentials:'same-origin', cache:'no-store', redirect:'error',
        headers:{'Content-Type':'application/json'},
        body:JSON.stringify({action:'display',input:{id,device,endpoint:subscription.endpoint}}),
    })
    if (!result.ok) return
    const { message, title } = await result.json()
    if (!message) return
    await self.registration.showNotification(title === '기념일 알리기' ? title : '두리번', {
        body:message, icon:'/push-icon.png', badge:'/push-badge.png',
        tag:'duribun-'+id, data:{id}, renotify:false,
    })
}
self.addEventListener('push', event => {
    if (event.data) event.waitUntil(show(event.data.json()))
})
self.addEventListener('notificationclick', event => {
    event.notification.close()
    const id = event.notification.data?.id
    if (uuid.test(id)) event.waitUntil(self.clients.openWindow('/app/places?push='+id))
})
