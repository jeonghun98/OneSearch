import { useEffect, useRef, useState, type ReactNode } from 'react'
import { destinationMarker } from './destinationMarkers'
import { loadMaps, type Overlay } from './kakaoMaps'
import type { Place } from './transit'

interface Pin { id: string; content: HTMLElement; overlay: Overlay }

export function KakaoMap({appKey, origin, destinations, ranks, selected, onSelect, children}: {
  appKey: string; origin: Place; destinations: Place[]; ranks?: ReadonlyMap<string, number>; selected?: string | null
  onSelect?: (id: string) => void; children: ReactNode
}) {
  const host = useRef<HTMLDivElement>(null)
  const [pins, setPins] = useState<Pin[] | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const canvas = host.current!
    const markers: Pin[] = []
    let active = true
    let resize: ResizeObserver | undefined
    function clear() {
      resize?.disconnect()
      for (const pin of markers.splice(0)) {
        pin.content.onclick = null
        pin.overlay.setMap(null)
      }
      canvas.replaceChildren()
    }
    setPins(null)
    setFailed(false)
    loadMaps(appKey).then(maps => {
      if (!active) return
      const center = new maps.LatLng(origin.lat, origin.lng)
      const map = new maps.Map(canvas, {center, level: 4})
      const bounds = new maps.LatLngBounds()
      for (const [i, place] of [origin, ...destinations].entries()) {
        const position = new maps.LatLng(place.lat, place.lng)
        bounds.extend(position)
        const interactive = i > 0 && !!onSelect
        const content = document.createElement(interactive ? 'button' : 'span')
        content.className = i ? 'map-pin' : 'map-pin origin-pin'
        if (i === 0) content.textContent = '출'
        content.title = place.name
        content.setAttribute('aria-label', place.name + ' 위치')
        if (content instanceof HTMLButtonElement) {
          content.type = 'button'
          content.onclick = () => onSelect?.(place.id)
        } else {
          content.setAttribute('role', 'img')
        }
        const overlay = new maps.CustomOverlay({map, position, content, clickable: interactive})
        markers.push({id: place.id, content, overlay})
      }
      const fit = () => {
        map.relayout()
        if (destinations.length) map.setBounds(bounds)
      }
      fit()
      if (typeof ResizeObserver !== 'undefined') {
        resize = new ResizeObserver(fit)
        resize.observe(canvas)
      }
      setPins(markers)
    }).catch(() => {
      if (active) { clear(); setFailed(true) }
    })
    return () => { active = false; clear() }
  }, [appKey, origin, destinations, onSelect])

  useEffect(() => {
    if (!pins) return
    for (const [index, {id, content, overlay}] of pins.entries()) {
      if (index > 0) {
        const {label, color} = destinationMarker(id, index - 1, ranks)
        content.textContent = label
        content.style.color = color
      }
      if (content instanceof HTMLButtonElement) {
        content.setAttribute('aria-pressed', String(id === selected))
        overlay.setZIndex(id === selected ? 1 : 0)
      }
    }
  }, [pins, ranks, selected])

  return <>
    <div className="map-frame">
      <div ref={host} aria-label="카카오 배경지도" className={'kakao-canvas' + (pins ? '' : ' pending')}/>
      {!pins && children}
    </div>
    {failed && <p className="map-status" role="status">카카오 지도를 불러올 수 없어 좌표 위치도를 표시합니다.</p>}
  </>
}
