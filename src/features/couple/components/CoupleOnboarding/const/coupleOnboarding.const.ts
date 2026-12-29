export const TITLE = {
    select: '연인과 연결해요',
    create: '둘을 뭐라고 부를까요?',
    join: '받은 코드 입력',
    waiting: '초대장을 보내세요',
    cancel: '내 초대를 취소할까요?',
    active: '둘이 연결됐어요',
}

export const POSE = {
    select: 'letter',
    create: 'hello',
    join: 'letter',
    waiting: 'letter',
    cancel: 'letter',
    active: 'trip',
} as const

export const COPY = {
    create: '커플 코드 만들기',
    join: '받은 코드 입력하기',
    code: '초대 코드',
    name: '커플 이름',
    namePlaceholder: '커플 이름 입력',
    length: '1~20자로 적어 주세요.',
    paste: '영문 또는 숫자 6자리를 한 번에 붙여 넣어도 돼요.',
    enter: '초대 확인하기',
    send: '상대가 초대를 수락하면 자동으로 연결되고,',
    wait: '그때부터 기록할 수 있어요.',
    copy: '복사',
    copyLabel: '초대 코드 복사',
    copied: '코드를 복사했어요.',
    manual: '코드를 길게 눌러 직접 복사해 주세요.',
    refresh: '연결 확인',
    cancel: '내 초대 취소',
    confirm: '만든 코드는 더 이상 쓸 수 없어요. 받은 코드가 있다면 바로 입력할 수 있어요.',
    keep: '초대 유지하기',
    cancelJoin: '취소하고 받은 코드 입력하기',
    cancelRestart: '취소하고 처음으로',
    connected: '상대가 먼저 참여했어요. 연결을 끊으려면 마이에서 신청해 주세요.',
    home: '홈으로 가기',
    pending: '확인 중…',
    retry: '연결 상태 다시 확인하기',
    stillWaiting: '아직 상대가 참여하지 않았어요.',
}

export const ERROR: Record<string, string> = {
    name: '커플 이름을 1~20자로 적어 주세요.',
    invalid: '영문 또는 숫자로 된 여섯 자리를 확인해 주세요.',
    limit: '잠시 후 코드를 다시 확인해 주세요.',
    self_code: '내가 만든 코드예요. 상대에게 받은 코드를 입력해 주세요.',
    not_found: '찾을 수 없는 초대예요. 받은 코드를 다시 확인해 주세요.',
    full: '이미 두 사람이 연결된 코드예요. 다른 초대를 확인해 주세요.',
    already_member: '이미 참여한 공간이 있어요. 연결 상태를 확인해 주세요.',
    locked: '지금은 잠겨 있는 공간이에요. 다른 초대를 확인해 주세요.',
    unavailable: '연결 상태를 확인하지 못했어요. 잠시 후 다시 확인해 주세요.',
}
