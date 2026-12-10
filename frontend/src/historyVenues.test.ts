import { expect, it } from 'vitest'
import { historyVenues } from './historyVenues'

it('preserves every 2026 regional list and the separate exam levels of shared buildings', () => {
  const counts: Record<string, number> = {}
  for (const venue of historyVenues) {
    counts[venue.region] = (counts[venue.region] ?? 0) + 1
    expect(venue.zone && venue.address && venue.name).toBeTruthy()
    expect(venue.levels?.length).toBeGreaterThan(0)
    expect(venue.levels?.every(level => level === '심화' || level === '기본')).toBe(true)
    expect(venue.lat).toBeGreaterThan(33)
    expect(venue.lat).toBeLessThan(39)
    expect(venue.lng).toBeGreaterThan(124)
    expect(venue.lng).toBeLessThan(132)
  }
  expect(counts).toEqual({서울:67, 부산:21, 대구:14, 인천:8, 광주:13, 대전:15, 울산:6, 경기:34,
    강원:10, 충남:7, 충북:6, 경남:15, 경북:12, 전남:8, 전북:11, 제주:3})
  expect(new Set(historyVenues.map(v => [v.lat,v.lng].join(','))).size).toBe(236)
  expect(new Set(historyVenues.map(v => v.id)).size).toBe(250)
  expect(historyVenues.some(v => v.name === '마곡하늬중학교')).toBe(false)
  const halls = historyVenues.filter(v => v.name.startsWith('대구공업대학교')).map(v => v.levels)
  expect(halls).toEqual([['심화','기본'], ['심화'], ['기본']])
})
