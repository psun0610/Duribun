const root='/app/journal/'
export function entryPath(){
    if(typeof window==='undefined')return ''
    if(location.pathname.startsWith(root))return location.pathname.slice(root.length)
    return location.pathname==='/dev/v2-qa'?new URLSearchParams(location.search).get('page')??'':''
}

export function pageUrl(path:string){
    const url=new URL(location.href)
    if(url.pathname!=='/dev/v2-qa') return path || '/app/places'
    if(path)url.searchParams.set('page',path.slice(root.length))
    else url.searchParams.delete('page')
    return url.pathname+url.search
}
