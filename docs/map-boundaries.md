# 지도 탭의 시도 경계

홈과 지도 탭 오른쪽 아래의 ‘지도 출처 자세히 보기’에서 ‘행정 경계 SGIS / vuski 가공’을 누르면 [출처와 이용 조건](../public/maps/ux17/credits.txt)이 열린다. 지도 탭의 ‘지도 안내’에서도 같은 문서로 연결한다. [데이터 라이선스 3항](https://github.com/vuski/admdongkor/blob/master/LICENSE-DATA)에 따라 원자료인 SGIS와 가공자 vuski/admdongkor를 모두 표시하고 두리번의 추가 가공 내역과 CC BY 4.0 링크를 함께 제공한다.

[2026년 2월 1일 시도 경계](https://github.com/vuski/admdongkor/blob/master/parquet/simplified/sido_20260201_light.parquet)는 현재 앱의 광주와 전남 등 17개 시도 구분과 일치한다. 원본의 Git blob은 `fef45a0148a3f4f9b812f40cc2c5114ba4d7dee4`다. 시안의 변환 결과에서 지오메트리와 시도 약칭만 추출했다. 방문 수는 앱의 현재 기록으로만 계산하고 파일에는 넣지 않는다.

## 갱신 절차

1. [간소화 자료](https://github.com/vuski/admdongkor/tree/master/parquet/simplified)의 시도 파일과 이용 조건, 행정구역 변경 이력을 확인한다. 경계의 시도 단위가 앱과 다르면 과거 기록과 새 기록의 분류 기준을 먼저 정한다.
2. GeoParquet의 각 시도를 WGS84 경도와 위도 순서로 변환한다. 좌표는 소수점 여섯 자리로 반올림하고 Polygon과 MultiPolygon의 섬 및 내부 구멍을 보존한다. 속성은 map.const.ts의 REGION_NAMES에 맞춘 region 한 개만 남긴다.
3. GeoJSON FeatureCollection의 attribution에 두 출처와 라이선스, 변경 내용을 유지한다. public/maps/ux17 아래에 기준일을 포함한 새 파일을 두고 credits.txt, 이 문서의 원본 링크 및 해시, areaLayers.ts의 경로와 테스트를 함께 바꾼다.
4. 단위 검사로 지역 중복과 누락, 닫힌 고리, 경계 안팎 및 해안 판정을 확인한다. 실제 지도에서 전국과 각 시도 진입, 섬과 인접 지역, 상세 확대 후 점선과 채색 소거를 점검한다.
