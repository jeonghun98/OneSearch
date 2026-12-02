import { useMemo, useState } from 'react'
import { BusFront, Check, ChevronDown, Footprints, ListFilter, Route, TrainFront, TriangleAlert } from 'lucide-react'
import { failureLabels, minutes, type Place, ranked, type Result, type Sort } from './transit'
import { colors, Network } from './Network'

const modes = { WALK: ['도보', Footprints], SUBWAY: ['지하철', TrainFront], BUS: ['버스', BusFront] } as const
function Details({ result, place }: { result: Result; place: Place }) {
  return <section className="detail" aria-label={place.name + ' 상세 경로'}>
    <h3><Route size={16}/> 상세 경로</h3>
    {result.legs.length === 0 && <p>상세 구간 정보 없음</p>}
    <ol>{result.legs.map((leg, index) => {
      const [label, Icon] = modes[leg.mode]
      return <li key={index}><span className={'leg-icon ' + leg.mode}><Icon size={16}/></span>
        <div><strong>{leg.lineName ?? label}</strong><p>{leg.from ?? '정보 없음'} → {leg.to ?? '정보 없음'}</p></div>
        <span>{minutes(leg.durationSeconds)}</span>
      </li>
    })}</ol>
    <a className="map-link" href={`https://map.kakao.com/link/map/${encodeURIComponent(place.name)},${place.lat},${place.lng}`}
      target="_blank" rel="noopener noreferrer">카카오맵에서 목적지 보기</a>
  </section>
}
export function Results({ results, destinations, origin, catalog }: { catalog: Map<string, Place>; results: Result[]; destinations: string[]; origin: string }) {
  const [sort, setSort] = useState<Sort>('duration')
  const [selected, setSelected] = useState<string | null>(null)
  const mapPlaces = useMemo(() => destinations.map(id => catalog.get(id)!), [destinations, catalog])
  const ordered = ranked(results, sort)
  const failed = results.filter(r => r.status !== 'OK')
  return <section className="results panel" aria-label="비교 결과">
    <div className="results-title"><div><span className="eyebrow"><Route size={15}/> 대중교통</span><h2>비교 결과</h2></div>
      <span className="result-count">{ordered.length} / {results.length}곳 조회 성공</span></div>
    <Network origin={catalog.get(origin)!} destinations={mapPlaces}
      selected={selected} onSelect={setSelected}/>
    <p className="summary">{catalog.get(origin)?.name} 출발</p>
    {ordered.length > 0 && <>
      <div className="sort" role="group" aria-label="결과 정렬"><ListFilter size={16}/>
        {([['duration','소요 시간순'],['transfers','환승 적은 순']] as const).map(([value,label]) =>
          <button key={value} aria-pressed={sort === value} onClick={() => setSort(value)}>{sort === value && <Check size={13}/>} {label}</button>)}</div>
      <div className="cards">{ordered.map((result, rank) => {
        const id = result.destinationId
        const open = selected === id
        const lines = [...new Set(result.legs.filter(leg => leg.mode !== 'WALK').map(leg => leg.lineName ?? modes[leg.mode][0]))]
        return <article className={'result-card' + (open ? ' selected' : '')} key={id}>
          <button className="card-button" type="button" aria-expanded={open} onClick={() => setSelected(open ? null : id)}>
            <span className="rank" style={{color: colors[destinations.indexOf(id)]}}>{rank+1}</span>
            <span className="card-main"><strong>{catalog.get(id)?.name}</strong>{catalog.get(id)?.address && <span>{catalog.get(id)?.address}</span>}<span>{lines.join(' · ')}</span>
              <span>환승 {result.transferCount === null ? '정보 없음' : result.transferCount+'회'} · 도보 {minutes(result.walkSeconds)}</span></span>
            <b>{minutes(result.durationSeconds)}</b><ChevronDown size={16}/></button>
          {open && <Details result={result} place={catalog.get(id)!}/>}
        </article>
      })}</div>
    </>}
    {failed.length > 0 && <section className="failures"><h3><TriangleAlert size={16}/>{ordered.length ? '비교에서 제외된 목적지' : '조회 가능한 경로가 없습니다'}</h3>
      {failed.map(r => <div key={r.destinationId} className={selected === r.destinationId ? 'selected-failure' : undefined}><button type="button" aria-pressed={selected === r.destinationId} onClick={() => setSelected(r.destinationId)}><strong>{catalog.get(r.destinationId)?.name}</strong></button><span>{r.status !== 'OK' && failureLabels[r.status]}</span></div>)}
    </section>}
  </section>
}
