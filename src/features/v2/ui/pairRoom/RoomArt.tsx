import { Button } from '@/components/ui/Button'
import { RoomIllustration } from './RoomIllustration'
import { Pendant } from '../SnackTable'
import s from './RoomArt.module.scss'

type RoomProps = {
  night: boolean
  skyNight?: boolean
  onLight: () => void
  onCloset: () => void
  playing: boolean
}

export function RoomArt({ night, skyNight, onLight, onCloset, playing }: RoomProps) {
  return <div className={s.room} data-night={night} data-playing={playing}
    onClick={event => event.stopPropagation()} onPointerDown={event => event.stopPropagation()}>
    <RoomIllustration night={skyNight??night}/>
    <Button variant="neutral" className={s.lamp} type="button" disabled={playing} aria-label={night ? '불 켜기' : '불 끄기'} onClick={onLight}>
      <Pendant on={night} />
    </Button>
    <Button variant="neutral" className={s.closet} type="button" disabled={playing} aria-label="옷장" onClick={onCloset}>
      <svg viewBox="0 0 58 54" aria-hidden>
        <path d="M20 7 6 14 2 26l10 5 4-6v21q13 4 26 0V25l4 6 10-5-4-12-14-7q-9 13-18 0Z" fill="#fff8df" stroke="#aa6744" strokeWidth="3" strokeLinejoin="round"/>
        <path d="M26 29q-5-7-1-9 3-2 5 1 3-3 5 0 3 4-5 10Z" fill="#f69883"/>
      </svg>
    </Button>

  </div>
}
