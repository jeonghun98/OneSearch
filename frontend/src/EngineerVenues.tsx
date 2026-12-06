import venueData from './engineerVenues.json'
import { PlacePicker } from './PlacePicker'
import type { Place } from './transit'

type RegionalPlace = Place & {region: string}
interface Venue { region: string; name: string; address: string; lat?: number; lng?: number }
export interface VenueSelection { venue: Venue; place: Place | null }
const venues: Venue[] = venueData
const regions = [...new Set(venues.map(venue => venue.region))]

function knownPlace(venue: Venue): RegionalPlace | null {
  if (typeof venue.lat !== 'number' || typeof venue.lng !== 'number') return null
  return { region: venue.region, id: 'exam-' + venue.region + '-' + venue.name, name: venue.name, address: venue.address, lat: venue.lat, lng: venue.lng }
}

// Haversine's half-chord is monotonic with great-circle distance.
export function nearestVenues(origin: Place | null): RegionalPlace[] {
  if (!origin) return []
  const rad = Math.PI / 180
  const candidates = new Map<string, {place: RegionalPlace; distance: number}>()
  for (const venue of venues) {
    const place = knownPlace(venue)
    if (!place || (place.lat === origin.lat && place.lng === origin.lng)) continue
    const location = place.lat + ',' + place.lng
    if (candidates.has(location)) continue
    const distance = Math.sin((place.lat-origin.lat)*rad/2)**2
      + Math.cos(origin.lat*rad)*Math.cos(place.lat*rad)*Math.sin((place.lng-origin.lng)*rad/2)**2
    candidates.set(location,{place,distance})
  }
  return [...candidates.values()].sort((a,b) => a.distance-b.distance).slice(0,5).map(item => item.place)
}

export function EngineerVenues({ selection, origin, nearest, region, onRegion, onChange }: {
  nearest: RegionalPlace[]; region: string; onRegion: (region: string) => void
  selection: VenueSelection[]; origin: Place | null; onChange: (value: VenueSelection[]) => void
}) {
  const regional = venues.filter(venue => venue.region === region)
  return <>
    <p className="exam-source">2026년 정기 기사 제1회 필기 개설 예정 목록입니다. 이 자료에는 종목별 구분이 없습니다. 응시할 회차의 종목별 시험장과 잔여석은 <a href="https://www.q-net.or.kr/" target="_blank" rel="noopener noreferrer">큐넷 원서접수</a>에서 확인하세요.</p>
    <label htmlFor="exam-region" className="field-label">관할기관</label>
    <select id="exam-region" className="destination-mode" value={region}
      onChange={event => onRegion(event.target.value)}>
      <option value="">전국 · 출발지에서 가까운 5곳</option>
      {regions.map(value => <option key={value}>{value}</option>)}
    </select>
    {!region ? <>
      <p className="exam-source">{origin ? '좌표가 확인된 시험장 중 직선거리로 최대 5곳을 골랐습니다. 비교 결과는 대중교통 소요 시간순입니다.' : '출발지를 선택하면 가까운 시험장을 표시합니다.'}</p>
      <ul className="exam-venues">{nearest.map(place => <li key={place.id}><strong>{place.name}</strong><span>{place.region} 관할 · {place.address}</span></li>)}</ul>
    </> : <>
      <h3 className="field-label">{region} 시험장 {regional.length}곳 <small>선택 {selection.length} / 5</small></h3>
      <p className="exam-source">{regional.length < 2 ? '이 관할의 시험장은 한 곳입니다. 여러 곳을 비교하려면 전국 또는 다른 관할을 선택하세요.' : '비교할 시험장 2~5곳을 선택하세요.'}</p>
      <ul className="venue-options">{regional.map(venue => {
        const checked = selection.some(row => row.venue === venue)
        return <li key={venue.name}><label>
          <input type="checkbox" checked={checked} disabled={!checked && selection.length >= 5}
            onChange={() => onChange(checked ? selection.filter(row => row.venue !== venue)
              : [...selection, {venue, place: knownPlace(venue)}])}/>
          <span>{venue.name}{venue.address && <small className="venue-address">{venue.address}</small>}</span>
        </label></li>
      })}</ul>
      {selection.filter(row => !knownPlace(row.venue)).map(row => <div key={row.venue.name} className="exam-location">
        <strong>{row.venue.name}</strong>
        <p className="exam-source">등록된 도로명주소를 조회한 뒤 주소가 일치하는 결과를 선택하세요.</p>
        <PlacePicker label={row.venue.name} value={row.place} fixedAddress={row.venue.address}
          blocked={[...(origin ? [origin] : []), ...selection.flatMap(other => other !== row && other.place ? [other.place] : [])]}
          onChange={place => onChange(selection.map(item => item === row ? {...row, place} : item))}/>
      </div>)}
    </>}
  </>
}
