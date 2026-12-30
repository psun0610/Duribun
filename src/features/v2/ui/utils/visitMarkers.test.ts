import { describe, expect, it } from 'vitest'

import type { Camera, Located } from '../types/map.types'
import { REGION_NAMES } from '../const/map.const'
import { AREA_LABELS } from '../const/visitMarkers.const'
import { nationwide } from './atlasCamera'
import { arrangeMarkers, borderLabels, fitRegionTargets, groupName, regionLabels, visitMarkers } from './visitMarkers'

const place = (region:string, longitude:number, index=0):Located => ({
    id:region+index, region, longitude, latitude:35.87, date:null, name:region, address:region,
    kind:'visited', category:'activity', version:1, mine:false, partner:false, myRated:false, partnerRated:false, thumbnail:null,
})
const camera:Camera = {center:[128.7,35.87],zoom:7.5}
const daegu = Array.from({length:9},(_,i)=>place('대구',128.6+i*.001,i))
const north = [place('경북',128.75),place('경북',128.8,1),place('경북',128.81,2)]

describe('atlas markers',()=>{
    it('keeps all destinations and leads with Seoul or a metropolitan city',()=>{
        const labels=['경기','인천','서울'].map(text=>({text,point:AREA_LABELS[text],x:50,y:80,dx:0,dy:0}))
        const targets=(n:number)=>fitRegionTargets(labels.slice(0,n),100,112,44,0,true)
        expect(targets(2)[0].names).toEqual(['인천','경기'])
        expect(targets(3)[0].names).toEqual(['서울','인천','경기'])
    })
    it('shows 17 province names and no individual pins in overview',()=>{
        expect(Object.keys(AREA_LABELS).sort()).toEqual([...REGION_NAMES].sort())
        expect(visitMarkers(daegu,camera,390,400,true)).toEqual([])
    })
    it('keeps a border visit with its province even if the other group is close',()=>{
        const markers = visitMarkers([...daegu,...north],camera,390,400,false)
        expect(markers.map(groupName)).toEqual(['대구','경북'])
        expect(markers.map(m=>m.places.length)).toEqual([9,3])
    })
    it('keeps both names when two targets occupy the same point',()=>{
        const markers = visitMarkers([...daegu,place('경북',128.6),place('경북',128.61,1)],camera,390,400,false)
        expect(markers.map(groupName)).toEqual(['대구','경북'])
        const [a,b] = arrangeMarkers(markers,true,390,400)
        expect(Math.hypot(a.dx-b.dx,a.dy-b.dy)).toBeGreaterThanOrEqual(33)
    })
    it.each([4.43,4.5,4.62,4.7,4.85,5.2,5.6,6])('leaves all region labels reachable at zoom %s',zoom=>{
        const names = regionLabels({center:[127.62,36.06],zoom},zoom>5?768:328,zoom>5?720:360)
        expect(names).toHaveLength(17)
        for (const a of names) for (const b of names) if (a!==b) {
            expect(Math.abs(a.x+a.dx-b.x-b.dx)>=30 || Math.abs(a.y+a.dy-b.y-b.dy)>=24).toBe(true)
        }
    })
    it.each([[292,264],[332,264],[410,278],[460,334]])('keeps home region labels clear of the controls and credits (%i x %i)',(w,h)=>{
        const names=regionLabels(nationwide(w,h),w,h)
        expect(names).toHaveLength(17)
        for (const name of names) {
            const x=name.x+name.dx,y=name.y+name.dy
            expect(y+12).toBeLessThan(h-(w<316?30:16))
            expect(x+15<w-57 || Math.abs(y-h/2)>57).toBe(true)
        }
    })
    it.each([[328,360,56,96],[358,390,44,20],[288,360,44,40],[460,500,44,20]])('keeps every region selectable at %ipx', (width,height,size,credits)=>{
        const anchors=regionLabels(nationwide(width,height),width,height)
        const labels=fitRegionTargets(anchors,width,height,size,credits)
        expect(labels.flatMap(p=>p.names).sort()).toEqual([...REGION_NAMES].sort())
        for (const a of labels) for (const b of labels) if (a!==b) {
            expect(Math.abs(a.x+a.dx-b.x-b.dx)>=size || Math.abs(a.y+a.dy-b.y-b.dy)>=size).toBe(true)
        }
    })
    it('only labels a detailed boundary if both sides can be identified',()=>{
        const detail = {...camera,zoom:13}
        const labels = borderLabels(detail,360,380,[],p=>p[0]<128.7?'대구':'경북')
        expect(labels.map(l=>l.text)).toEqual(['대구','경북'])
        expect(borderLabels(detail,360,380,[],()=>'대구')).toEqual([])
    })
    it('expands to individual pins without including visits outside the viewport',()=>{
        const markers = visitMarkers([daegu[0],...north],{center:[128.8,35.87],zoom:13},390,400,false)
        expect(markers.map(m=>m.places)).toEqual([[north[1]],[north[2]]])
    })
})
