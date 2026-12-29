import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {describe, expect, it, vi} from 'vitest'

import type {Growth, Place} from '../../types'
import type {Session} from '../types/ui.types'
import {DateCard} from './Tiles'
import {daysFrom} from './utils/day.utils'

const visit: Place = {
    id:'first', name:'우리 장소', category:'pending', date:'2026-12-12', kind:'visited',
    address:'', region:'', thumbnail:null, photos:[], version:1,
    mine:true, partner:false, myRated:false, partnerRated:true,
}
const growth: Growth = {
    seat:0, pet:{species:'bear',name:'곰',configured:true}, item:'trailPack', pose:'none',
    xp:42, revision:1, snack:false, recent:[], cherry:true,
    weekly:{visits:0,registered:false,reviewed:false,snacked:false},
    partner:{pet:{species:'mochi',name:'떡',configured:true},xp:360,item:'filmCamera',pose:'none',reaction:'spin'},
}

const renderCard = (place:Place, pets = growth) => {
    const session: Session = {
        api:{photo:vi.fn(()=>'/image.webp'),run:vi.fn(),search:vi.fn(),locate:vi.fn(),upload:vi.fn(),logout:vi.fn()},
        busy:false, state:{ok:true,growth:pets}, revision:1, refresh:vi.fn(), save:vi.fn(), check:vi.fn(),
    }
    const [day] = daysFrom([place],{'2026-12-12':{
        date:'2026-12-12',line:'',title:'',cover:'hidden-photo',order:[],revision:1,
    }})
    const html = renderToStaticMarkup(createElement(DateCard,{day,session,show:vi.fn()}))
    return {html, photo:session.api.photo}
}

describe('사진이 없는 날짜별 기록',()=>{
    it('공개되지 않은 표지나 상대 후기 대신 두리만 표시하고 사진 주소를 만들지 않는다',()=>{
        const {html,photo} = renderCard(visit)
        expect(html).toContain('data-scene="park"')
        expect(html).not.toContain('hidden-photo')
        expect(photo).not.toHaveBeenCalled()
        expect(html.match(/data-(?:species|stage|travel)="[^"]+"/g)).toEqual([
            'data-species="bear"','data-stage="1"','data-travel="trailPack"',
            'data-species="mochi"','data-stage="4"','data-travel="filmCamera"',
        ])
    })
    it('반대쪽 기기에서도 두리의 순서와 개별 착장은 같다',()=>{
        const other = {...growth,...growth.partner,seat:1 as const,partner:{
            pet:{species:'bear' as const,name:'곰',configured:true},xp:growth.xp,item:growth.item,pose:growth.pose,reaction:'heart' as const,
        }}
        expect(renderCard(visit,other).html).toBe(renderCard(visit).html)
    })
    it('조회 도중에는 장면의 자리를 유지하고 보이는 사진이 있으면 콜라주가 우선한다',()=>{
        const loading = renderCard({...visit,live:'loading'})
        expect(loading.html).toContain('data-skeleton="image"')
        expect(loading.html).not.toContain('data-species')
        const visible = renderCard({...visit,photos:[{id:'mine',path:'mine.webp',mine:true}]})
        expect(visible.html).toContain('data-count="1"')
        expect(visible.html).not.toContain('data-scene')
        expect(visible.photo).toHaveBeenCalledWith('mine.webp',true)
    })
})
