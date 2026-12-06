import { expect, it } from 'vitest'
import venues from './engineerVenues.json'

it('covers the offices and unique venue addresses in the 2026 first-session catalog', () => {
  expect(venues).toHaveLength(242)
  expect(new Set(venues.map(venue => venue.region)).size).toBe(32)
  expect(new Set(venues.map(venue => venue.region + ':' + venue.name)).size).toBe(venues.length)
  expect(new Set(venues.map(venue => venue.address)).size).toBe(venues.length)
  const coordinates = new Set<string>()
  for (const {name, region, address, lat, lng} of venues) {
    expect(name.trim() && region.trim() && address.trim()).toBeTruthy()
    if (lat === undefined && lng === undefined) continue
    expect(lat).toBeGreaterThan(33)
    expect(lat).toBeLessThan(39)
    expect(lng).toBeGreaterThan(124)
    expect(lng).toBeLessThan(132)
    coordinates.add(lat + ',' + lng)
  }
  expect(venues.filter(venue => venue.lat !== undefined)).toHaveLength(235)
  expect(coordinates.size).toBe(235)
})
