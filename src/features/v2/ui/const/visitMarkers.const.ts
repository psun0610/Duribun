import type { Point } from '../types/map.types'

// Display anchors only. Keep the capital area and smaller cities legible at country scale.
export const AREA_LABELS: Record<string,Point> = {
    서울:[127.07,37.64], 경기:[127.64,37.16], 인천:[126.25,37.36], 강원:[128.27,37.78],
    대구:[128.6015,35.8698], 경북:[128.90,36.55], 충북:[127.92,36.78], 충남:[126.62,36.52],
    경남:[128.04,35.39], 전남:[126.80,34.70], 전북:[127.17,35.68], 울산:[129.46,35.59],
    부산:[129.12,35.04], 광주:[126.85,35.20], 대전:[127.4,36.29], 제주:[126.55,33.37], 세종:[127.16,36.57],
}

// Pixel offsets at minimum zoom keep the 30×24 targets apart. Taper to zero at zoom 6.
export const LABEL_OFFSETS: Record<string,Point> = {
    서울:[6,-9], 경기:[0,-4], 인천:[-10,0], 충남:[-15,0], 충북:[5,4], 경북:[5,0],
    세종:[0,-7], 대전:[0,6], 경남:[0,4], 전북:[0,4], 광주:[0,8], 전남:[0,12],
}

export const COMPACT_ZOOM = 8.35
export const DETAIL_ZOOM = 11.65
