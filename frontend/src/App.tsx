import { useRef, useState, type FormEvent } from 'react'
import { ArrowUpDown, ChevronDown, CircleDot, FlaskConical, Info, LoaderCircle, MapPin, Plus, Search, TrainFront, Waypoints, X } from 'lucide-react'
import { colors, Network } from './Network'
import { Results } from './Results'
import { compare, placeById, places, type Result } from './transit'

function Picker({ label, value, blocked, onChange, color, removable }: {
  label: string; value: string; blocked: string[]; onChange: (id: string) => void
  color?: string; removable?: () => void
}) {
  return <div className="picker-row"><div className="picker">
    {color ? <MapPin size={17} style={{color}}/> : <CircleDot className="origin-icon" size={17}/>}
    <select aria-label={label} value={value} onChange={e => onChange(e.target.value)}>
      <option value="" disabled>장소 선택</option>
      {places.map(p => <option key={p.id} value={p.id} disabled={blocked.includes(p.id) && value !== p.id}>{p.name}</option>)}
    </select><ChevronDown size={15} className="chevron"/></div>
    {removable && <button type="button" className="remove" aria-label={label+' 삭제'} onClick={removable}><X size={15}/></button>}
  </div>
}

export default function App() {
  const [origin, setOrigin] = useState('seoul')
  const [destinations, setDestinations] = useState(['hongdae','yeouido','gangnam'])
  const [results, setResults] = useState<Result[] | null>(null)
  const [error, setError] = useState('')
  const [loading, setLoading] = useState(false)
  const provider = results?.[0]?.provider
  const modeLabel = provider === 'KAKAO' ? '카카오맵' : provider === 'MOCK' ? '샘플 모드' : '샘플 장소'
  const notice = provider === 'KAKAO' ? '카카오맵 경로 · 조회 시점의 예상 소요 시간입니다'
    : provider === 'MOCK' ? '샘플 경로 · 실제 교통정보가 아닙니다' : '서울의 샘플 장소를 선택해 비교할 수 있습니다'
  const output = useRef<HTMLDivElement>(null)
  const pending = useRef(false)
  const reset = () => { setResults(null); setError('') }
  const edit = (next: string[]) => { reset(); setDestinations(next) }
  async function submit(e: FormEvent) {
    e.preventDefault()
    if (pending.current) return
    const from = placeById.get(origin)
    const to = destinations.flatMap(id => placeById.get(id) ?? [])
    if (!from || to.length !== destinations.length || to.length < 2 || to.length > 5 ||
      new Set([origin, ...destinations]).size !== destinations.length+1) {
      setError('출발지와 서로 다른 후보 목적지 2~5곳을 모두 선택해 주세요.')
      return
    }
    pending.current = true
    reset(); setLoading(true)
    try {
      setResults(await compare(from, to))
      requestAnimationFrame(() => output.current?.focus())
    }
    catch (err) { setError(err instanceof TypeError ? '비교 서버에 연결할 수 없습니다. 다시 시도해 주세요.' : err instanceof Error ? err.message : '경로를 조회할 수 없습니다.') }
    finally { pending.current = false; setLoading(false) }
  }
  return <>
    <header className="top"><div className="wrap top-inner">
      <span className="brand"><span className="logo"><Waypoints size={23}/></span>OneSearch</span>
      <span className="nav-item"><ArrowUpDown size={15}/>경로 비교</span>
      <span className="sample">{provider === 'KAKAO' ? <MapPin size={14}/> : <FlaskConical size={14}/>} {modeLabel}</span>
    </div></header>
    <main className="wrap"><div className="intro">
      <div className="intro-symbol"><TrainFront size={19}/><span>대중교통</span></div>
      <h1>목적지 경로 비교<span>.</span></h1><p>한 출발지에서 여러 목적지까지, 소요 시간과 환승을 비교하세요.</p>
    </div>
    <div className="workspace"><form onSubmit={submit} className="form panel" noValidate>
      <div className="form-title"><span className="title-icon"><Waypoints size={19}/></span><h2>경로 설정</h2></div>
      <fieldset disabled={loading}><legend className="sr">비교할 장소</legend>
        <div className="field-label">출발지</div>
        <Picker label="출발지" value={origin} blocked={destinations} onChange={id => {reset(); setOrigin(id)}}/>
        <div className="dest-block"><div className="field-label">후보 목적지 <small>{destinations.length} / 5</small></div>
          <div className="fields">{destinations.map((id,i) => <Picker key={i} label={'목적지 '+(i+1)} value={id} blocked={[origin,...destinations]} color={colors[i]}
            removable={destinations.length > 2 ? () => edit(destinations.filter((_,index) => index !== i)) : undefined}
            onChange={value => edit(destinations.map((v,index) => index === i ? value : v))}/>)}</div>
          {destinations.length < 5 && <button type="button" className="add" onClick={() => edit([...destinations,''])}><Plus size={15}/> 목적지 추가</button>}
        </div>
        <button className="submit" type="submit">{loading ? <LoaderCircle className="spin" size={18}/> : <Search size={18}/>} {loading ? '비교 중…' : '경로 비교하기'}</button>
      </fieldset>
      {error && <p className="error" role="alert">{error}</p>}
    </form>
    <div className="output" ref={output} tabIndex={-1}>
      {loading ? <section role="status" className="panel waiting"><LoaderCircle className="spin" size={32}/><h2>경로 비교 중</h2><p>목적지별 대중교통 경로를 조회하고 있습니다.</p></section>
        : results ? <Results results={results} origin={origin} destinations={destinations}/> : <Network origin={origin} destinations={destinations}/>}
    </div></div>
    <p className="notice"><Info size={15}/> {notice}</p>
    </main>
  </>
}
