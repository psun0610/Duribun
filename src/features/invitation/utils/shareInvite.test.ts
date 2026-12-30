import { afterEach, expect, it, vi } from 'vitest'
import { shareInvite, shareOnDevice } from './shareInvite'

const origin='https://duribun.vercel.app'
const couple={kind:'couple',name:'두리',code:'ABC123'} as const
const friend={kind:'friend',code:'XYZ789'} as const

function setup() {
    const share=vi.fn(), writeText=vi.fn()
    vi.stubGlobal('location',{origin})
    vi.stubGlobal('navigator',{share,clipboard:{writeText}})
    const sdk={isInitialized:vi.fn().mockReturnValue(false),init:vi.fn(),Share:{sendDefault:vi.fn()}}
    return {sdk,share,writeText}
}

afterEach(()=>vi.unstubAllGlobals())

it('커플과 친구 초대에 각각의 모바일 및 웹 주소를 전달한다',async()=>{
    const {sdk,share}=setup()
    await shareInvite(couple,'key',sdk)
    sdk.isInitialized.mockReturnValue(true)
    await shareInvite(friend,'key',sdk)
    expect(sdk.init).toHaveBeenCalledTimes(1)
    const cards=sdk.Share.sendDefault.mock.calls.map(([data])=>data)
    expect(cards.map(card=>card.content.imageUrl)).toEqual([origin+'/invites/couple.png',origin+'/invites/friend.png'])
    expect(cards.map(card=>card.content.title)).toEqual(['두리님이 보낸 커플 초대장','두리번 친구 초대장'])
    for (const card of cards) {
        expect(card.objectType).toBe('feed')
        expect(card.buttons).toEqual([{title:'초대장 열기',link:card.content.link}])
    }
    expect(cards.map(card=>card.content.link)).toEqual(
        ['/pair-invite#couple=ABC123','/app/friends?friendInvite=XYZ789'].map(path=>({
            webUrl:origin+path,mobileWebUrl:origin+path,
        }))
    )
    expect(share).not.toHaveBeenCalled()
})

it('키가 없을 때 기기 공유를 취소하면 복사하지 않는다',async()=>{
    const {sdk,share,writeText}=setup()
    share.mockRejectedValue({name:'AbortError'})
    expect(await shareInvite(friend,undefined,sdk)).toBe('')
    expect(sdk.init).not.toHaveBeenCalled()
    expect(share).toHaveBeenCalledWith(expect.objectContaining({url:origin+'/app/friends?friendInvite=XYZ789'}))
    expect(writeText).not.toHaveBeenCalled()
})

it('SDK와 기기 공유가 실패하면 초대 링크를 복사한다',async()=>{
    const {sdk,share,writeText}=setup()
    sdk.Share.sendDefault.mockImplementation(()=>{throw new Error()})
    share.mockRejectedValue(new Error())
    expect(await shareInvite(couple,'key',sdk)).toContain('복사했어요')
    expect(writeText).toHaveBeenCalledWith(origin+'/pair-invite#couple=ABC123')
})

it('다른 방법으로 공유할 때는 기기 공유창에 커플 초대 링크를 전달한다',async()=>{
    const {share,writeText}=setup()
    await shareOnDevice(couple)
    expect(share).toHaveBeenCalledWith(expect.objectContaining({url:origin+'/pair-invite#couple=ABC123'}))
    expect(writeText).not.toHaveBeenCalled()
})

it('기기 공유를 지원하지 않으면 친구 초대 링크를 복사한다',async()=>{
    const {writeText}=setup()
    vi.stubGlobal('navigator',{clipboard:{writeText}})
    expect(await shareOnDevice(friend)).toBe('초대 링크를 복사했어요.')
    expect(writeText).toHaveBeenCalledWith(origin+'/app/friends?friendInvite=XYZ789')
})

it('최초 클릭 시 초기화 후에만 생성되는 카카오 공유 모듈을 사용한다',async()=>{
    const {sdk,share}=setup()
    const shareModule=sdk.Share
    const coldSdk={
        ...sdk,
        get Share() {
            if (!sdk.init.mock.calls.length) throw new Error('SDK not initialized')
            return shareModule
        },
    }
    await shareInvite(couple,'key',coldSdk)
    expect(sdk.init).toHaveBeenCalledWith('key')
    expect(shareModule.sendDefault).toHaveBeenCalledOnce()
    expect(share).not.toHaveBeenCalled()
})
