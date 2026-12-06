import type { Place } from './transit'

// Haversine's half-chord is monotonic with great-circle distance.
export function nearestPlaces<T extends Place>(origin: Place | null, places: T[]): T[] {
  if (!origin) return []
  const rad = Math.PI / 180
  const candidates = new Map<string, {place: T; distance: number}>()
  for (const place of places) {
    if (place.id === origin.id || (place.lat === origin.lat && place.lng === origin.lng)) continue
    const location = place.lat + ',' + place.lng
    if (candidates.has(location)) continue
    const distance = Math.sin((place.lat-origin.lat)*rad/2)**2
      + Math.cos(origin.lat*rad)*Math.cos(place.lat*rad)*Math.sin((place.lng-origin.lng)*rad/2)**2
    candidates.set(location,{place,distance})
  }
  return [...candidates.values()].sort((a,b) => a.distance-b.distance).slice(0,5).map(item => item.place)
}
