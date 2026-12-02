interface Position { getLat(): number; getLng(): number }
interface Bounds { extend(point: Position): void }
interface MapView { setBounds(bounds: Bounds): void; relayout(): void }
export interface Overlay { setMap(map: MapView | null): void; setZIndex(index: number): void }
interface Maps {
  load(ready: () => void): void
  LatLng: new (lat: number, lng: number) => Position
  LatLngBounds: new () => Bounds
  Map: new (host: HTMLElement, options: {center: Position; level: number}) => MapView
  CustomOverlay: new (options: {map: MapView; position: Position; content: HTMLElement; clickable: boolean}) => Overlay
}
declare global {
  interface Window { kakao?: {maps: Maps} }
}

// StrictMode and the preview/results views share the same script and initialization.
let sdk: Promise<Maps> | undefined
export function loadMaps(key: string): Promise<Maps> {
  return sdk ??= new Promise((resolve, reject) => {
    const script = document.createElement('script')
    const cleanup = () => {
      window.clearTimeout(timeout)
      script.onload = null
      script.onerror = null
    }
    const fail = () => {
      cleanup()
      script.remove()
      reject(new Error('지도 SDK를 불러올 수 없습니다.'))
    }
    const timeout = window.setTimeout(fail, 8000)
    function initialize() {
      const maps = window.kakao?.maps
      if (!maps?.load) { fail(); return }
      try {
        maps.load(() => { cleanup(); resolve(maps) })
      } catch { fail() }
    }
    if (window.kakao?.maps) { initialize(); return }
    const url = new URL('https://dapi.kakao.com/v2/maps/sdk.js')
    url.search = new URLSearchParams({appkey: key, autoload: 'false'}).toString()
    script.src = url.href
    script.async = true
    script.onload = initialize
    script.onerror = fail
    document.head.append(script)
  })
}
