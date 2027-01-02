const tagText:Record<string,string>={
    '분위기':'분위기가 좋아요', '재미':'재미있어요', '예약 추천':'예약을 추천해요',
    '사진 명소':'사진이 잘 나와요', '데이트 추천':'데이트하기 좋아요','다시 가고 싶음':'또 가고 싶어요',
    '맛':'맛있어요','서비스':'친절해요','가격':'가격이 좋아요','뷰':'전망이 좋아요',
}

export function reviewTagLabel(label:string):string {
    return Object.hasOwn(tagText,label) ? tagText[label] : label
}

export function reviewHashtag(label:string):string {
    return '#' + reviewTagLabel(label).replace(/\s+/g,'')
}

export function matchesReviewTag(tags:readonly string[],query:string):boolean {
    const term=query.trim().replace(/^#/,'').replace(/\s+/g,'').toLowerCase()
    return !!term && tags.some(tag=>[tag,reviewTagLabel(tag)].some(value=>
        value.replace(/\s+/g,'').toLowerCase().includes(term)))
}
