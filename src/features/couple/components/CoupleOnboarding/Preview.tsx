'use client'

import { useState } from 'react'
import type { Result } from '@/features/v2/types'
import type { CoupleOnboardingProps } from './types/coupleOnboarding.types'
import { CoupleOnboarding } from './CoupleOnboarding'

const fixture = (screen: string): CoupleOnboardingProps => {
    const solo: Result = {
        ok: true, status: 'none',
        self: {id:'a', displayName:'윤서', email:'a@example.test', avatarUrl:null},
    }
    const waiting: Result = {
        ...solo, status:'waiting', coupleId:'ab', code:'K7D2P9', canCancelInvite:true, name:'산책단',
    }
    const pair: Result = {
        ...solo, status:'active', coupleId:'ab', name:'산책단',
        partner:{displayName:'지우', avatarUrl:null},
    }
    let current = screen === 'onboarding' ? solo : waiting
    return {
        initial: current,
        preview: async code => code === waiting.code ? {sender:'지우'} : {error:'not_found'},
        run: async (action, input) => {
            if (action === 'create') current = {...waiting, name:''}
            if (action === 'join') {
                if (input?.code !== waiting.code) return {ok:false,error:'not_found'}
                current = pair
            }
            if (action === 'cancelInvite') {
                current = screen === 'onboarding-race' ? pair : solo
                if (current.status === 'active') return {ok:false,error:'connected'}
            }
            return current
        },
        logout: async () => { window.location.assign('/login') },
        home: '/dev/v2-qa?screen=empty',
    }
}

export const OnboardingPreview = ({screen}: {screen:string}) => {
    const [sample] = useState(() => fixture(screen))
    return <CoupleOnboarding {...sample}/>
}
