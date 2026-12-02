import { useMemo, useState } from 'react'
import { BusFront, Check, ChevronDown, Footprints, ListFilter, Route, TrainFront, TriangleAlert } from 'lucide-react'
import { failureLabels, minutes, type Place, ranked, type Result, type RouteSummary, type Sort } from './transit'
import { destinationMarker } from './destinationMarkers'
import { Network } from './Network'

const modes = { WALK: ['도보', Footprints], SUBWAY: ['지하철', TrainFront], BUS: ['버스', BusFront] } as const
const filters = [
  ['ALL', '버스+지하철'], ['SUBWAY', '지하철'], ['BUS', '버스'],
] as const
type Filter = typeof filters[number][0]

function fastestMatching(result: Result, filter: Filter) {
  if (filter === 'ALL') return result
  // The API orders the representative and its alternatives by Route.FASTEST.
  return [result, ...(result.alternatives ?? [])].find(route =>
    route.legs.some(leg => leg.mode === filter) &&
    route.legs.every(leg => leg.mode === 'WALK' || leg.mode === filter))
}

function mapPoint(place: Place) {
  return `${encodeURIComponent(place.name)},${place.lat},${place.lng}`
}

function Details({ route, origin, place }: { route: RouteSummary; origin: Place; place: Place }) {
  return <section className="detail" aria-label={place.name + ' 상세 경로'}>
    <h3><Route size={16}/> 상세 경로</h3>
    {route.legs.length === 0 && <p>상세 구간 정보 없음</p>}
    <ol>{route.legs.map((leg, index) => {
      const [label, Icon] = modes[leg.mode]
      return <li key={index}><span className={'leg-icon ' + leg.mode}><Icon size={16}/></span>
        <div><strong>{leg.lineName ?? label}</strong><p>{leg.from ?? '정보 없음'} → {leg.to ?? '정보 없음'}</p></div>
        <span>{minutes(leg.durationSeconds)}</span>
      </li>
    })}</ol>
    <a className="map-link" href={`https://map.kakao.com/link/by/traffic/${mapPoint(origin)}/${mapPoint(place)}`}
      target="_blank" rel="noopener noreferrer">카카오맵에서 길찾기</a>
  </section>
}
export function Results({ title, results, destinations, origin, catalog }: { title: string; catalog: Map<string, Place>; results: Result[]; destinations: string[]; origin: string }) {
  const [sort, setSort] = useState<Sort>('duration')
  const [selected, setSelected] = useState<string | null>(null)
  const [filter, setFilter] = useState<Filter>('ALL')
  const mapPlaces = useMemo(() => destinations.map(id => catalog.get(id)!), [destinations, catalog])
  const matched: Result[] = []
  const excluded: {id: string; reason: string}[] = []
  for (const result of results) {
    if (result.status !== 'OK') {
      excluded.push({id: result.destinationId, reason: failureLabels[result.status]})
      continue
    }
    const route = fastestMatching(result, filter)
    if (route) matched.push({...result, ...route})
    else excluded.push({id: result.destinationId, reason: '조건에 맞는 경로 없음'})
  }
  const ordered = ranked(matched, sort)
  const ranks = new Map(ordered.map((result, index) => [result.destinationId, index + 1]))
  return <section className="results panel" aria-label="비교 결과">
    <div className="results-title"><div><span className="eyebrow"><Route size={15}/> 대중교통</span><h2>{title}</h2></div>
      <span className="result-count">{ordered.length} / {results.length}곳 비교 가능</span></div>
    <Network origin={catalog.get(origin)!} destinations={mapPlaces} ranks={ranks}
      selected={selected} onSelect={setSelected}/>
    <p className="summary">{catalog.get(origin)?.name} 출발</p>
    <div className="sort mode-filter" role="group" aria-label="교통수단">
      {filters.map(([value, label]) => <button type="button" key={value} aria-pressed={filter === value}
        onClick={() => setFilter(value)}>{label}</button>)}
    </div>
    {ordered.length > 0 && <>
      <div className="sort" role="group" aria-label="결과 정렬"><ListFilter size={16}/>
        {([['duration','소요 시간순'],['transfers','환승 적은 순']] as const).map(([value,label]) =>
          <button key={value} aria-pressed={sort === value} onClick={() => setSort(value)}>{sort === value && <Check size={13}/>} {label}</button>)}</div>
      <div className="cards">{ordered.map(result => {
        const id = result.destinationId
        const marker = destinationMarker(id, destinations.indexOf(id), ranks)
        const open = selected === id
        const lines = [...new Set(result.legs.filter(leg => leg.mode !== 'WALK').map(leg => leg.lineName ?? modes[leg.mode][0]))]
        return <article className={'result-card' + (open ? ' selected' : '')} key={id}>
          <button className="card-button" type="button" aria-expanded={open} onClick={() => setSelected(open ? null : id)}>
            <span className="rank" style={{color: marker.color}}>{marker.label}</span>
            <span className="card-main"><strong>{catalog.get(id)?.name}</strong>{catalog.get(id)?.address && <span>{catalog.get(id)?.address}</span>}<span>{lines.join(' · ')}</span>
              <span>환승 {result.transferCount === null ? '정보 없음' : result.transferCount+'회'} · 도보 {minutes(result.walkSeconds)}</span></span>
            <b>{minutes(result.durationSeconds)}</b><ChevronDown size={16}/></button>
          {open && <Details origin={catalog.get(origin)!} route={result} place={catalog.get(id)!}/>}
        </article>
      })}</div>
    </>}
    {excluded.length > 0 && <section className="failures"><h3><TriangleAlert size={16}/>{ordered.length ? '비교에서 제외된 목적지' : '비교 가능한 경로가 없습니다'}</h3>
      {excluded.map(r => <div key={r.id} className={selected === r.id ? 'selected-failure' : undefined}><button type="button" aria-pressed={selected === r.id} onClick={() => setSelected(r.id)}><strong>{catalog.get(r.id)?.name}</strong></button><span>{r.reason}</span></div>)}
    </section>}
  </section>
}
