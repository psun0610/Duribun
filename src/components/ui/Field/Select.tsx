'use client'

import { Children, isValidElement, useEffect, useId, useImperativeHandle, useLayoutEffect, useRef, useState } from 'react'
import type { KeyboardEvent, ReactNode, ComponentProps } from 'react'
import { createPortal } from 'react-dom'
import { Check, ChevronDown } from 'lucide-react'
import { Button } from '../Button'
import type { SelectProps } from './types/field.types'
import { getClassName } from './utils/field.utils'

import styles from './Field.module.scss'
import s from './Select.module.scss'

function optionsOf(children:ReactNode) {
    return Children.toArray(children).flatMap(child=>{
        if (!isValidElement<ComponentProps<'option'>>(child) || child.type !== 'option') return []
        const {value, label, disabled, children:text} = child.props
        const name = label ?? Children.toArray(text).join('')
        return [{value:String(value ?? name), name, disabled:!!disabled}]
    })
}

function Picker({children, className, ref, id, disabled, required, autoFocus, onChange, onInvalid,
    'aria-label':label, 'aria-labelledby':labelledBy, 'aria-describedby':description, 'aria-invalid':invalid,
    ...props}:SelectProps) {
    const uid = useId()
    const trigger = useRef<HTMLButtonElement>(null)
    const field = useRef<HTMLSelectElement>(null)
    const list = useRef<HTMLDivElement>(null)
    useImperativeHandle(ref,()=>field.current!,[])
    const items = optionsOf(children)
    const [local,setLocal] = useState(props.defaultValue)
    const [target,setTarget] = useState<HTMLElement|null>(null)
    const [cursor,setCursor] = useState(-1)
    const [failed,setFailed] = useState(false)
    const typing = useRef({prefix:'',time:0})
    const open = !!target && !disabled
    const selected = items.findIndex(item=>item.value===String(props.value ?? local))
    const choice = selected>=0 ? selected : items.findIndex(item=>!item.disabled)
    const first = items.findIndex(item=>!item.disabled)
    const current = items[cursor] && !items[cursor].disabled ? cursor : first
    const close = () => setTarget(null)
    const expand = (index=choice) => {
        const button=trigger.current
        if (!button || button.matches(':disabled') || first<0) return
        button.focus({preventScroll:true})
        setCursor(items[index]?.disabled ? first : index)
        setTarget(button.closest('dialog') ?? document.body)
    }
    const choose = (index:number) => {
        const select=field.current
        if (!select || !items[index] || items[index].disabled || select.matches(':disabled')) return
        close()
        trigger.current?.focus({preventScroll:true})
        if (select.value===items[index].value) return
        select.value=items[index].value
        select.dispatchEvent(new Event('input',{bubbles:true}))
        select.dispatchEvent(new Event('change',{bubbles:true}))
    }
    useEffect(()=>{
        const form=field.current?.form
        const reset=()=>{setLocal(props.defaultValue);setFailed(false);close()}
        form?.addEventListener('reset',reset)
        return ()=>form?.removeEventListener('reset',reset)
    },[props.defaultValue])

    useLayoutEffect(()=>{
        const button=trigger.current, menu=list.current
        if (!button || !menu || !open) return
        const viewport=window.visualViewport
        const position=()=>{
            const box=button.getBoundingClientRect()
            const edge=12, gap=6
            const left=viewport?.offsetLeft ?? 0, top=viewport?.offsetTop ?? 0
            const width=viewport?.width ?? window.innerWidth, height=viewport?.height ?? window.innerHeight
            const above=box.top-top-edge-gap, below=top+height-box.bottom-edge-gap
            const up=below<Math.min(menu.scrollHeight,264) && above>below
            const w=Math.min(Math.max(box.width,144),width-2*edge)
            menu.style.width=w+'px'
            menu.style.maxHeight=Math.max(44,Math.min(up?above:below,300))+'px'
            menu.style.left=Math.max(left+edge,Math.min(box.left,left+width-w-edge))+'px'
            menu.style.top=(up ? box.top-gap-menu.offsetHeight : box.bottom+gap)+'px'
            menu.style.transformOrigin=up?'bottom':'top'
        }
        const cancel=(e:Event)=>{e.preventDefault();e.stopImmediatePropagation();close()}
        const outside=(e:Event)=>{
            if (!(e.target instanceof Node) || menu.contains(e.target) || button.contains(e.target)) return
            // A single tap outside the sheet should dismiss just the open list.
            if (e.target===dialog) {
                // Touching an option can focus its host dialog before the click.
                if (e.type==='focusin') return
                e.stopPropagation()
            }
            close()
        }
        menu.showPopover?.()
        position()
        const frame=requestAnimationFrame(position)
        const resize=new ResizeObserver(position)
        resize.observe(button)
        const dialog=button.closest('dialog')
        dialog?.addEventListener('cancel',cancel,true)
        document.addEventListener('pointerdown',outside,true)
        document.addEventListener('focusin',outside,true)
        window.addEventListener('scroll',position,true)
        viewport?.addEventListener('resize',position)
        window.addEventListener('resize',position)
        return ()=>{
            cancelAnimationFrame(frame)
            resize.disconnect()
            dialog?.removeEventListener('cancel',cancel,true)
            document.removeEventListener('pointerdown',outside,true)
            document.removeEventListener('focusin',outside,true)
            window.removeEventListener('scroll',position,true)
            viewport?.removeEventListener('resize',position)
            window.removeEventListener('resize',position)
        }
    },[open])
    useLayoutEffect(()=>{
        const menu=list.current, row=document.getElementById(uid+'-'+current)
        if (!row || !menu) return
        if (row.offsetTop<menu.scrollTop) menu.scrollTop=row.offsetTop
        else if(row.offsetTop+row.offsetHeight>menu.scrollTop+menu.clientHeight)
            menu.scrollTop=row.offsetTop+row.offsetHeight-menu.clientHeight
    },[current,open,uid])

    const keydown=(e:KeyboardEvent<HTMLButtonElement>)=>{
        if (e.key==='Tab') {close();return}
        if (e.key==='Escape' && open) {e.preventDefault();e.stopPropagation();close();return}
        if (e.key==='Enter'||e.key===' ') {
            e.preventDefault()
            if (open) choose(current)
            else expand()
            return
        }
        const arrow=e.key==='ArrowDown'||e.key==='ArrowUp'
        let next=-1
        if (arrow) {
            const delta=e.key==='ArrowDown'?1:-1
            next=(open?current:choice)+delta
            while (items[next]?.disabled) next+=delta
            if(!items[next]) next=open?current:choice
        } else if(e.key==='Home') next=first
        else if(e.key==='End') next=items.reduce((last,o,i)=>o.disabled?last:i,first)
        else if(e.key.length===1&&!e.altKey&&!e.ctrlKey&&!e.metaKey) {
            const time=performance.now()
            const prefix=(time-typing.current.time>700?'':typing.current.prefix)+e.key.toLowerCase()
            typing.current={prefix,time}
            next=items.findIndex(item=>!item.disabled&&item.name.toLowerCase().startsWith(prefix))
        } else return
        e.preventDefault()
        if(next>=0) expand(next)
    }
    return <>
        <Button variant="custom" ref={trigger} id={id} role="combobox" autoFocus={autoFocus} disabled={disabled}
            aria-label={label} aria-labelledby={labelledBy} aria-describedby={description}
            aria-required={required} aria-invalid={invalid ?? (failed||undefined)}
            aria-expanded={open} aria-controls={open?uid:undefined} aria-haspopup="listbox"
            aria-activedescendant={open&&current>=0?uid+'-'+current:undefined}
            data-value={items[choice]?.value} className={getClassName(styles.control,s.trigger,className)}
            onClick={()=>open?close():expand()} onKeyDown={keydown}>
            <span>{items[choice]?.name}</span><ChevronDown size={18} aria-hidden/>
        </Button>
        {/* Retain form validation, FormData, refs and the native change event contract. */}
        <select {...props} ref={field} required={required} disabled={disabled} hidden tabIndex={-1}
            className={s.bridge} onInvalid={e=>{
                onInvalid?.(e)
                if(!e.defaultPrevented){e.preventDefault();setFailed(true);trigger.current?.focus()}
            }} onChange={e=>{setLocal(e.target.value);setFailed(false);onChange?.(e)}}>
            {children}
        </select>
        {open&&createPortal(<div ref={list} popover="manual" role="listbox" id={uid}
            aria-label={label} aria-labelledby={labelledBy} className={s.menu}
            onPointerDown={e=>{if(e.pointerType==='mouse')e.preventDefault()}}>
            {items.map((item,i)=>item.disabled && !item.value ? null : <div role="option" key={item.value} id={uid+'-'+i}
                aria-selected={i===choice} aria-disabled={item.disabled||undefined}
                data-active={i===current||undefined} onClick={e=>{e.preventDefault();choose(i)}}>
                <span>{item.name}</span>{i===choice&&!item.disabled&&<Check size={18} aria-hidden/>}
            </div>)}
        </div>,target)}
    </>
}

export const Select = ({className,...props}:SelectProps) =>
    props.multiple || (props.size ?? 0)>1
        ? <select {...props} className={getClassName(styles.control,className)}/>
        : <Picker {...props} className={className}/>
