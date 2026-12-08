import { expect, it } from 'vitest'
import catalog from './chamberVenues.json'

const venues: {id: string; name: string; address: string; region: string; lat?: number; lng?: number; written: number[]; practical: number[]}[] = catalog

it('preserves the 2026-12-07 official room selections for both subjects and grades', () => {
  expect(venues).toHaveLength(130)
  expect(new Set(venues.map(venue => venue.id)).size).toBe(venues.length)
  expect(new Set(venues.map(venue => venue.region)).size).toBe(10)
  for (const venue of venues) {
    expect(venue.name.trim() && venue.address.trim()).toBeTruthy()
    expect(venue.id).toMatch(/^chamber-\d+$/)
  }
  for (const grade of [1,2]) {
    expect(venues.filter(venue => venue.written.includes(grade))).toHaveLength(68)
    expect(venues.filter(venue => venue.practical.includes(grade))).toHaveLength(grade === 1 ? 56 : 61)
  }
})

it('locates all 68 written exam listings at 61 distinct route destinations in Korea', () => {
  const written = venues.filter(venue => venue.written.length > 0)
  expect(written).toHaveLength(68)
  for (const {id, lat, lng} of written) {
    expect(lat, id).toBeGreaterThan(33)
    expect(lat, id).toBeLessThan(39)
    expect(lng, id).toBeGreaterThan(124)
    expect(lng, id).toBeLessThan(132)
  }
  expect(new Set(written.map(venue => venue.lat + ',' + venue.lng)).size).toBe(61)
})
