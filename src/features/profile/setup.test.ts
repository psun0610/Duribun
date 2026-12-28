import { beforeEach, expect, it, vi } from 'vitest'

import { saveProfile } from './actions'
import { getProfileInitialValues } from './utils/profileMetadata.utils'

const insert = vi.hoisted(() => vi.fn())
const getServerUser = vi.hoisted(() => vi.fn())
vi.mock('@/lib/supabase/server', () => ({
    createServerSupabaseClient: async () => ({ rpc: (_:string, input:unknown) => insert(input) }),
    getServerUser,
}))

const form = new FormData()
beforeEach(() => {
    insert.mockReset().mockResolvedValue({error:null})
    getServerUser.mockResolvedValue({
        id:'me', app_metadata:{provider:'kakao'}, user_metadata:{picture:'https://picture.example/p'},
        email:'kakao@example.com',
    })
    form.set('owner','me')
    form.set('birthDate','2000-02-29')
    form.set('name','   윤서 ')
    form.set('email','input@example.com')
    form.delete('photo')
})

it('asks for a profile email and accepts manual input when Kakao supplies none', async () => {
    const appMetadata = { provider: 'kakao' }
    getServerUser.mockResolvedValue({ id: 'me', app_metadata: appMetadata, user_metadata: {} })
    const initial = getProfileInitialValues({
        appMetadata, userMetadata: {}, userEmail: null, profile: null,
    })
    expect(initial).toMatchObject({ email: '', isEmailDisabled: false })
    form.set('email', '')
    expect(await saveProfile({}, form)).toEqual({ error: 'email' })
    expect(insert).not.toHaveBeenCalled()
    form.set('email', ' manual@example.com ')
    await expect(saveProfile({}, form)).rejects.toThrow('NEXT_REDIRECT')
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({ p_email: 'manual@example.com' }))
})
it('saves a default avatar, trimmed name and editable profile email', async () => {
    await expect(saveProfile({}, form)).rejects.toThrow('NEXT_REDIRECT')
    expect(insert).toHaveBeenCalledWith({
        p_email:'input@example.com',p_name:'윤서',p_avatar:null,p_birth:'2000-02-29',
    })
})
it('uses provider photo only after explicit selection', async () => {
    form.set('photo','provider')
    await expect(saveProfile({}, form)).rejects.toThrow('NEXT_REDIRECT')
    expect(insert).toHaveBeenCalledWith(expect.objectContaining({p_avatar:'https://picture.example/p'}))
})
it.each(['google','custom:naver','email'])('prefills only social email for %s', provider => {
    const values = getProfileInitialValues({
        appMetadata:{provider},userMetadata:{account_email:'other@example.com'},
        userEmail:'test@example.com',profile:null,
    })
    expect(values.email).toBe(provider==='email' ? '' : 'test@example.com')
    expect(values.isEmailDisabled).toBe(false)
})
it.each([' ', '가'.repeat(21)])('rejects invalid display name %s', async name => {
    form.set('name',name)
    expect(await saveProfile({}, form)).toEqual({error:'name'})
    expect(insert).not.toHaveBeenCalled()
})
it('does not submit into another session', async () => {
    form.set('owner','other')
    expect(await saveProfile({}, form)).toEqual({error:'session'})
    expect(insert).not.toHaveBeenCalled()
})

it.each(['','2001-02-29','3000-01-01','2026-04-31','20010101'])('rejects invalid birthday %s', async value=>{
    form.set('birthDate',value)
    expect(await saveProfile({},form)).toEqual({error:'birthDate'})
    expect(insert).not.toHaveBeenCalled()
})
it('prefills only complete provider dates',()=>{
    const fields = {appMetadata:{provider:'kakao'},userEmail:null,profile:null}
    expect(getProfileInitialValues({...fields,userMetadata:{kakao_account:{birthyear:'2000',birthday:'0229'}}}).birthDate).toBe('2000-02-29')
    expect(getProfileInitialValues({...fields,userMetadata:{birthday:'0229'}}).birthDate).toBe('')
})
