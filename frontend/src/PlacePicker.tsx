import { useEffect, useRef, useState } from 'react'
import { ChevronDown, CircleDot, MapPin, Search, X } from 'lucide-react'
import { places, type Place } from './transit'

const same = (a: Place, b: Place) => a.id === b.id || a.lng === b.lng && a.lat === b.lat

export function PlacePicker({ label, value, blocked, onChange, color, removable, fixedAddress }: {
  label: string; value: Place | null; blocked: Place[]; onChange: (place: Place | null) => void
  color?: string; fixedAddress?: string; removable?: () => void
}) {
  const [open, setOpen] = useState(!!fixedAddress && !value)
  const [term, setTerm] = useState(value?.name ?? '')
  const [type, setType] = useState('keyword')
  const [matches, setMatches] = useState<Place[]>([])
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const current = useRef<AbortController | null>(null)
  useEffect(() => () => current.current?.abort(), [])

  function clearSearch() {
    current.current?.abort()
    setBusy(false)
    setMatches([])
    setMessage('')
  }

  function choose(place: Place) {
    clearSearch()
    setTerm(place.name)
    setOpen(false)
    onChange(place)
  }

  async function search() {
    clearSearch()
    const searchTerm = fixedAddress ?? term.trim()
    if (!searchTerm) {
      setMessage('검색어를 입력해 주세요.')
      return
    }
    const request = new AbortController()
    current.current = request
    setBusy(true)
    try {
      const query = new URLSearchParams({query: searchTerm, type: fixedAddress ? 'address' : type})
      const response = await fetch('/api/places/search?' + query, {signal: request.signal})
      if (request.signal.aborted) return
      if (!response.ok) {
        setMessage(response.status === 429 ? '조회 한도 초과' :
          response.status === 504 ? '응답 시간 초과' : '장소를 검색할 수 없습니다.')
        return
      }
      const data = await response.json()
      if (request.signal.aborted) return
      setMatches(data.places)
      if (!data.places.length) setMessage('검색 결과 없음')
    } catch {
      if (!request.signal.aborted) setMessage('장소를 검색할 수 없습니다.')
    } finally {
      if (!request.signal.aborted) setBusy(false)
    }
  }

  return <div className="place-picker" onKeyDown={event => {
    if (event.key === 'Escape') { clearSearch(); setOpen(false) }
  }}>
    <div className="picker-row">
      <label className="picker">
        {color ? <MapPin size={17} style={{color}}/> : <CircleDot className="origin-icon" size={17}/>}
        <input aria-label={label+' 검색어'} value={fixedAddress ?? term} readOnly={!!fixedAddress} maxLength={100} placeholder="장소명 또는 주소 검색"
          onFocus={() => setOpen(true)} onClick={() => setOpen(true)}
          onChange={event => {
            clearSearch()
            setTerm(event.target.value)
            setOpen(true)
            if (value) onChange(null)
          }} onKeyDown={event => {
            if (event.key === 'Enter') {
              event.preventDefault()
              if (!event.nativeEvent.isComposing) { setOpen(true); void search() }
            }
          }}/>
      </label>
      {!fixedAddress && <label className="quick-pick" title={label+' 목록에서 선택'}>
        목록 <ChevronDown size={13}/>
        <select aria-label={label+' 목록에서 선택'} value="" onChange={event => {
          const place = places.find(p => p.id === event.target.value)
          if (place) choose(place)
        }}>
          <option value="" disabled>목록에서 선택</option>
          {places.map(p => <option key={p.id} value={p.id} disabled={blocked.some(q => same(p,q))}>{p.name}</option>)}
        </select>
      </label>}
      {removable && <button type="button" className="remove" aria-label={label+' 삭제'} onClick={removable}><X size={15}/></button>}
    </div>
    {value?.address && <p className="selected-address">{value.address}</p>}
    {open && <div className="place-search">
      <select aria-label={label+' 검색 유형'} value={fixedAddress ? 'address' : type} disabled={!!fixedAddress} onChange={event => {
        clearSearch()
        setType(event.target.value === 'address' ? 'address' : 'keyword')
        if (value) onChange(null)
      }}>
        <option value="keyword">장소명</option><option value="address">주소</option>
      </select>
      <button type="button" className="lookup" onClick={search} disabled={busy}><Search size={15}/>조회</button>
      <button type="button" aria-label={label+' 검색 닫기'} onClick={() => { clearSearch(); setOpen(false) }}>닫기</button>
      {(busy || message) && <p role="status">{busy ? '검색 중…' : message}</p>}
      {matches.length > 0 && <ul aria-label={label+' 검색 결과'}>{matches.map(p => <li key={p.id}>
        <button type="button" disabled={blocked.some(q => same(p,q))} onClick={() => choose(p)}>
          <strong>{p.name}</strong> <span>{p.address}</span>
        </button></li>)}</ul>}
    </div>}
  </div>
}
