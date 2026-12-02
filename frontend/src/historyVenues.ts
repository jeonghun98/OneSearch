import type { Place } from './transit'

export const historyVenueSource = 'https://www.historyexam.go.kr/pageLink.do?area=01&link=examArea'

// 서울1 시험장 현황의 도로명주소 기준 위치. 회차별 접수 가능 여부는 별도 확인한다.
export const historyVenues: Place[] = [
  {id: 'history-bongyeong', name: '봉영여자중학교', address: '서울특별시 양천구 목동동로2길 68',
    lng: 126.86019842592, lat: 37.5092159752312},
  {id: 'history-magok-hani', name: '마곡하늬중학교', address: '서울특별시 강서구 마곡서1로 16',
    lng: 126.820984775861, lat: 37.5581678959806},
  {id: 'history-yanggang', name: '양강중학교', address: '서울특별시 양천구 중앙로 319',
    lng: 126.849620267451, lat: 37.5249101622153},
]
