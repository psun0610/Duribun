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

export function compareRegions(a:string,b:string) {
    const index=(name:string)=>{
        const i=REGION_NAMES.indexOf(name)
        return i<0 ? REGION_NAMES.length : i
    }
    return index(a)-index(b) || a.localeCompare(b,'ko')
}
// Camera presets for the main extent. Outlying islands remain navigable in the source.
export const REGION_VIEWS: Record<string,[number,number,number]> = {
    대구:[128.596,35.979,8.03],경북:[128.875,36.279,7.48],서울:[126.99,37.565,8.8],경기:[127.20,37.30,7.88],
    부산:[129.066,35.18,9.21],제주:[126.55,33.38,8.29],인천:[126.633,37.475,9.05],강원:[128.34,37.65,7.54],
    광주:[126.868,35.15,9.35],대전:[127.4,36.35,9.32],울산:[129.24,35.538,9.03],세종:[127.256,36.55,9.35],
    전북:[127.13,35.7,7.79],전남:[126.95,34.91,7.53],충북:[127.81,36.72,7.8],충남:[126.83,36.55,7.85],경남:[128.24,35.36,7.76],
}
export const PROVINCES: Record<string, string> = {
    충청북도:'충북', 충청남도:'충남', 전라북도:'전북', 전라남도:'전남',
    경상북도:'경북', 경상남도:'경남', 강원특별자치도:'강원', 전북특별자치도:'전북', 제주특별자치도:'제주',
}
export const NATIONAL_CENTER: Point = [127.62,36.06]
export const HOME_START_ZOOM = 13.25
export const HOME_MIN_ZOOM = 4.43
export const ATLAS_MIN_ZOOM = 4.7
// The visit fills are transparent at this scale. Detailed outlines can follow the first paint.
export const AREA_FILL_LIMIT = 13
export const INITIAL_FOCUS_GRACE_MS = 350
export const MAP_BOUNDS: [Point, Point] = [[119,29],[137,42]]
export const MOTION_QUERY = '(prefers-reduced-motion: reduce)'
