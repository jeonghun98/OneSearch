import { useEffect, useRef, useState } from 'react'
import { ChevronDown, CircleDot, MapPin, Search, X } from 'lucide-react'
import { places, type Place } from './transit'

interface Match extends Place { address: string }
const same = (a: Place, b: Place) => a.id === b.id || a.lng === b.lng && a.lat === b.lat

export function PlacePicker({ label, value, blocked, onChange, color, removable }: {
  label: string; value: Place | null; blocked: Place[]; onChange: (p: Place) => void
  color?: string; removable?: () => void
}) {
  const [open, setOpen] = useState(false)
  const [term, setTerm] = useState('')
  const [type, setType] = useState('keyword')
  const [matches, setMatches] = useState<Match[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])
  function clear() {
    current.current?.abort()
    setBusy(false); setMatches([]); setMessage('')
  }
  async function search() {
    clear()
    if (!term.trim()) { setMessage('검색어를 입력해 주세요.'); return }
    const request = new AbortController()
    current.current = request
    setBusy(true)
    try {
      const query = new URLSearchParams({query: term.trim(), type})
      const response = await fetch('/api/places/search?' + query, {signal: request.signal})
      if (!response.ok) throw new Error(response.status === 429 ? '조회 한도 초과' :
        response.status === 504 ? '응답 시간 초과' : '장소를 검색할 수 없습니다.')
      const data = await response.json()
      if (request.signal.aborted) return
      setMatches(data.places)
      setMessage(data.places.length ? '' : '검색 결과 없음')
    } catch (e) {
      if (!request.signal.aborted) setMessage(e instanceof Error ? e.message : '장소 검색 실패')
    } finally {
      if (!request.signal.aborted) setBusy(false)
    }
  }
  const options = value && !places.some(p => p.id === value.id) ? [...places, value] : places
  function choose(p: Place) {
    clear(); setOpen(false); onChange({id:p.id, name:p.name, lng:p.lng, lat:p.lat})
  }

  return <div className="place-picker"><div className="picker-row"><div className="picker">
    {color ? <MapPin size={17} style={{color}}/> : <CircleDot className="origin-icon" size={17}/>}
    <select aria-label={label} value={value?.id ?? ''} onChange={e => choose(options.find(p => p.id === e.target.value)!)}>
      <option value="" disabled>장소 선택</option>
      {options.map(p => <option key={p.id} value={p.id} disabled={blocked.some(q => same(p,q))}>{p.name}</option>)}
    </select><ChevronDown size={15} className="chevron"/></div>
    <button type="button" className="remove" aria-label={label+' 검색'} aria-expanded={open} onClick={() => {clear();setOpen(!open)}}><Search size={16}/></button>
    {removable && <button type="button" className="remove" aria-label={label+' 삭제'} onClick={removable}><X size={15}/></button>}
  </div>
  {open && <div className="place-search">
    <select aria-label={label+' 검색 유형'} value={type} onChange={e => {clear();setType(e.target.value)}}>
      <option value="keyword">장소명</option><option value="address">주소</option>
    </select>
    <input aria-label={label+' 검색어'} value={term} maxLength={100} placeholder="검색어 입력" onChange={e => {clear();setTerm(e.target.value)}}
      onKeyDown={e => {if(e.key === 'Enter'){e.preventDefault(); if(!e.nativeEvent.isComposing) void search()}}}/>
    <button type="button" onClick={search} disabled={busy}>조회</button>
    {busy || message ? <p role="status">{busy ? '검색 중…' : message}</p> : null}
    {matches.length > 0 && <ul>{matches.map(p => <li key={p.id}><button type="button" disabled={blocked.some(q => same(p,q))} onClick={() => choose(p)}>
      <strong>{p.name}</strong> <span>{p.address}</span></button></li>)}</ul>}
  </div>}</div>
}
