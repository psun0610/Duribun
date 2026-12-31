import {createElement} from 'react'
import {renderToStaticMarkup} from 'react-dom/server'
import {expect,it} from 'vitest'
import {WEEKLY_TREATS} from '../const/careRoom.const'
import {FoodIcon} from '../pet/FoodIcon'
import {SnackBite} from './Cookie'

const meals=['cookie','milk',...WEEKLY_TREATS.map(([,food])=>food)] as const
it.each(meals)('keeps the same %s artwork during biting',food=>{
    const image=renderToStaticMarkup(createElement(FoodIcon,{food}))
    const bite=renderToStaticMarkup(createElement('svg',null,createElement(SnackBite,{species:'cat',food})))
    expect(bite).toContain(image)
})
