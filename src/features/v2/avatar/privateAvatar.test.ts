import { expect, it } from 'vitest'
import sharp from 'sharp'
import { avatarBytes, localAvatars, readAvatar } from './privateAvatar'
import type { Result } from '../types'

const key = crypto.randomUUID()
const url = '/api/profile-photo/' + key
const self = { id: 'me', displayName: 'A', email:'a@example.com', avatarUrl: 'https://example.org/image' }
const partner = { displayName:'B', avatarUrl: 'https://profile.duribun.invalid/v3/' + key }

it('resolves only private references and keeps provider images', () => {
    const data: Result = {ok:true, self:{...self}, partner:{...partner}}
    localAvatars(data)
    expect(data.partner?.avatarUrl).toBe(url)
    expect(data.self?.avatarUrl).toBe(self.avatarUrl)
})

it('denies other identities and unrelated or disconnected pairs', async () => {
    const state: Result = {ok:true, self, partner:{...partner,avatarUrl:url}}
    expect(await readAvatar('someone', state, key)).toBeUndefined()
    expect(await readAvatar('me', state, key)).toBeUndefined()
    expect(await readAvatar('me', {...state,status:'active',coupleId:'pair'}, crypto.randomUUID())).toBeUndefined()
})

it('strips metadata and removes corners outside the circular crop', async () => {
    const sample = sharp({ create:{width:64,height:64,channels:3,background:'orange'} })
    const jpeg = await sample.withMetadata().jpeg().toBuffer()
    const image = await avatarBytes('data:image/jpeg;base64,' + jpeg.toString('base64'))
    expect(image).toBeDefined()
    const result = sharp(image)
    expect((await result.metadata()).exif).toBeUndefined()
    const pixels = await result.raw().toBuffer()
    expect(pixels[3]).toBe(0)
    expect(pixels[(32*64+32)*4+3]).toBe(255)
    expect(await avatarBytes('data:image/jpeg;base64,AA==')).toBeUndefined()
})
