import type { Point } from '../types/map.types'

// Initial viewport anchors for empty regions, never saved as place coordinates.
export const REGIONS: Record<string, Point> = {
    서울: [126.9784,37.5666], 부산: [129.1197,35.1551], 대구: [128.6015,35.8698],
    인천: [126.6173,37.474], 광주: [126.9178,35.147], 대전: [127.4277,36.3273],
    울산: [129.3193,35.5383], 세종: [127.288,36.48], 경기: [127.015,37.2828],
    강원: [128.9009,37.7596], 충북: [127.4903,36.635], 충남: [127.124,36.46],
    전북: [127.1521,35.815], 전남: [127.737,34.7398], 경북: [129.2107,35.835],
    경남: [128.4233,34.8452], 제주: [126.523,33.5167],
}
export const REGION_NAMES = Object.keys(REGIONS)
export const PROVINCES: Record<string, string> = {
    충청북도:'충북', 충청남도:'충남', 전라북도:'전북', 전라남도:'전남',
    경상북도:'경북', 경상남도:'경남', 강원특별자치도:'강원', 전북특별자치도:'전북', 제주특별자치도:'제주',
}
export const NATIONAL_CENTER: Point = [127.62,36.06]
export const MAP_BOUNDS: [Point, Point] = [[119,29],[137,42]]
export const MOTION_QUERY = '(prefers-reduced-motion: reduce)'
export const GREETINGS = ['같이 걸을까?', '쓰담쓰담, 좋아!', '다음은 어디로 갈까?']
