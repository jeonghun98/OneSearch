import { KakaoMap } from './KakaoMap'
import { Compass } from 'lucide-react'
import { type Place } from './transit'

import { destinationMarker } from './destinationMarkers'

// A local equirectangular projection, with a common scale on both axes.
function project(places: Place[]) {
  const latitudes = places.map(p => p.lat)
  const midpoint = (Math.min(...latitudes) + Math.max(...latitudes)) / 2
  const x = places.map(p => p.lng * Math.cos(midpoint * Math.PI / 180))
  const y = latitudes.map(lat => -lat)
  const left = Math.min(...x), right = Math.max(...x), top = Math.min(...y), bottom = Math.max(...y)
  const scale = Math.min(480 / Math.max(.0001,right-left), 170 / Math.max(.0001,bottom-top))
  return places.map((_,i) => ({
    x: 295 + (x[i] - (left+right)/2) * scale,
    y: 112 + (y[i] - (top+bottom)/2) * scale,
  }))
}

export function Network({origin, destinations, ranks, selected, onSelect}: {
  origin: Place; destinations: Place[]; ranks?: ReadonlyMap<string, number>; selected?: string | null; onSelect?: (id:string) => void
}) {
  const points = [origin,...destinations]
  const positions = project(points)
  const localMap = <svg className="network-art" viewBox="0 0 590 224" aria-label="위도와 경도로 배치한 출발지와 목적지">
      <defs><pattern id="location-grid" width="24" height="24" patternUnits="userSpaceOnUse">
        <path d="M 0 24 V 0 H 24" fill="none" stroke="#353c4a"/></pattern></defs>
      <rect width="590" height="224" fill="url(#location-grid)"/>
      {points.map((p,i) => {
        const {label, color} = i === 0 ? {label: '출', color: '#93aaff'} : destinationMarker(p.id, i-1, ranks)
        const interactive = i > 0 && !!onSelect
        return <g key={p.id} transform={`translate(${positions[i].x} ${positions[i].y})`}
          role={interactive ? 'button' : 'img'} aria-label={p.name+' 위치'} tabIndex={interactive ? 0 : undefined}
          aria-pressed={interactive ? selected === p.id : undefined}
          onClick={interactive ? () => onSelect(p.id) : undefined}
          onKeyDown={e => {if(interactive && (e.key === 'Enter' || e.key === ' ')){e.preventDefault();onSelect(p.id)}}}>
          <title>{p.name}</title>
          {selected === p.id && <circle r="21" fill="none" stroke={color} strokeWidth="3"/>}
          <circle r="14" fill="#1e2330" stroke={color} strokeWidth="2.5"/>
          <text textAnchor="middle" dominantBaseline="central" fill={color} fontSize="14" fontWeight="bold">{label}</text>
        </g>
      })}
    </svg>
  const appKey = import.meta.env.VITE_KAKAO_MAP_JS_KEY?.trim()
  return <section className="network panel location-map" aria-label="선택한 장소 위치도">
    <div className="network-heading"><h2>선택한 장소 위치도</h2><span><Compass size={15}/> 북쪽 ↑</span></div>
    {appKey ? <KakaoMap appKey={appKey} origin={origin} destinations={destinations} ranks={ranks} selected={selected} onSelect={onSelect}>
      {localMap}
    </KakaoMap> : localMap}
    <div className="location-legend"><span>출 · {origin.name}</span>{destinations.map((p,i) => {
      const {label, color} = destinationMarker(p.id, i, ranks)
      const entry = <><b style={{color}}>{label}</b> · {p.name}</>
      return onSelect ? <button key={p.id} type="button" onClick={() => onSelect(p.id)} aria-pressed={selected === p.id}>
        {entry}</button> : <span key={p.id}>{entry}</span>
    })}</div>
  </section>
}
