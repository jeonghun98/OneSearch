import { Route, TrainFront } from 'lucide-react'
import { places } from './transit'

// Diagram coordinates are illustrative. Colors identify the input slots.
const positions: Record<string, [number, number]> = {
  seoul: [326, 143], hongdae: [143, 119], yeouido: [199, 246], gangnam: [419, 280],
  sindorim: [89, 276], yongsan: [295, 198], 'no-route': [63, 64],
  timeout: [458, 62], error: [516, 166], limited: [528, 233],
}
const tracks = [
  ['#6476ef', 'M-20 65 H89 L143 119 H255 L279 143 H326 L381 88 H432 L458 62 H600'],
  ['#aa86eb', 'M-20 317 H48 L89 276 H169 L199 246 H264 L295 215 V198 L326 167 V143 L277 94 V56 L325 8 V-10'],
  ['#dc9474', 'M70 -10 V33 L102 65 V78 L143 119 V166 L199 222 V246 L233 280 H419 L462 237 H505 L550 192 H600'],
  ['#519d98', 'M-20 197 H69 L98 168 H171 L201 138 H251 L295 182 V198 L341 244 H383 L419 280 V333 L444 358'],
  ['#686a89', 'M350 -10 V46 L396 92 V130 L422 156 H506 L516 166 H600'],
]
export const colors = ['#68c7f3', '#b59af6', '#efa580', '#75c5ac', '#ec99bc']
const originColor = '#7394ff'
export function Network({ origin, destinations }: { origin: string; destinations: string[] }) {
  const selected = [origin, ...destinations.filter(Boolean)]
  return <section className="network panel" aria-label="선택한 장소 미리보기">
    <div className="network-heading"><span className="eyebrow"><Route size={15}/> ROUTE PREVIEW</span><h2>경로 미리보기</h2></div>
    <svg className="network-art" viewBox="0 0 590 350" role="img" aria-label="선택한 출발지와 후보 목적지를 표시한 서울 샘플 노선도">
      <defs>
        <pattern id="dots" width="15" height="15" patternUnits="userSpaceOnUse"><circle cx="1" cy="1" r=".85" fill="#39404e"/></pattern>
        <pattern id="blocks" width="90" height="62" patternTransform="rotate(-24)" patternUnits="userSpaceOnUse"><path d="M0 0H90V62H0Z M0 27H90 M29 0V27 M65 27V62" stroke="#1e242e" fill="none" strokeWidth="2"/></pattern>
      </defs>
      <rect width="590" height="350" fill="url(#blocks)"/><rect width="590" height="350" fill="url(#dots)"/>
      <path d="M-30 144 Q48 163 107 198 T227 220 Q275 227 320 202 T420 198 Q491 220 610 116" fill="none" stroke="#1d2f44" strokeWidth="20"/>
      <g fill="none" strokeLinecap="round" strokeLinejoin="round">{tracks.map(([color, d]) => <path key={color} stroke={color} opacity=".71" strokeWidth="3.2" d={d}/>)}</g>
      <g fill="#191e29" stroke="#9596b1" strokeWidth="2">{[[89,65],[255,119],[381,88],[279,143],[89,276],[233,280],[462,237],[98,168],[69,197],[341,244],[396,92],[326,167],[277,56],[143,166],[419,333],[295,198]].map(([x,y]) => <circle key={x+','+y} cx={x} cy={y} r="3.4"/>)}</g>
      {places.filter(p => selected.includes(p.id)).map(p => {
        const [x, y] = positions[p.id]
        const index = destinations.indexOf(p.id)
        const color = index === -1 ? originColor : colors[index]
        const width = p.name.length * 12 + 32
        const shift = Math.min(590 - width/2 - 4, Math.max(width/2+4, x)) - x
        return <g key={p.id} transform={`translate(${x} ${y})`}>
          <circle r="15" fill={color} opacity=".16"/><circle r="8" fill="#171b24" stroke={color} strokeWidth="3"/><circle r="3" fill={color}/>
          <g transform={`translate(${shift} -30)`}><rect x={-width/2} y="-12" width={width} height="25" rx="6" fill="#171c26" stroke={color} strokeOpacity=".65"/>
            <circle cx={-width/2+12} r="3.5" fill={color}/><text x="6" y="4" textAnchor="middle" fill="#edf0f7" fontSize="12" fontWeight="650">{p.name}</text></g>
        </g>
      })}
    </svg>
    <div className="network-footer"><span><i style={{background: originColor}}/>출발지</span><span><i className="ring"/>후보 목적지</span><small><TrainFront size={14}/> 샘플 노선도</small></div>
  </section>
}
