import { act, render, screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, expect, it, vi } from 'vitest'
import App from './App'
import { ranked, type Result } from './transit'

const hongdae: Result = {
  destinationId: 'hongdae', status: 'OK', provider: 'MOCK', durationSeconds: 1220,
  transferCount: 1, walkSeconds: 100,
  legs: [{ mode: 'SUBWAY', lineName: '샘플 지하철', from: '서울역', to: '홍대입구역', durationSeconds: 1120 }],
}
const yeouido: Result = { ...hongdae, destinationId: 'yeouido', transferCount: 0, durationSeconds: 1230,
  legs: [{ mode: 'BUS', lineName: '샘플 버스', from: '서울역', to: '여의도역', durationSeconds: 1130 }] }
const failure = (id: string, status: Result['status']): Result => ({
  destinationId: id, status, provider: 'MOCK', durationSeconds: null, transferCount: null, walkSeconds: null, legs: [],
})
const respond = (results: Result[]) => new Response(JSON.stringify({results}))
afterEach(() => vi.unstubAllGlobals())

it('submits the selected places once, sorts raw seconds and keeps the selected route open', async () => {
  const user = userEvent.setup()
  let finish!: (response: Response) => void
  const fetcher = vi.fn(() => new Promise<Response>(resolve => { finish = resolve }))
  vi.stubGlobal('fetch',fetcher)
  render(<App/>)
  await user.click(screen.getByRole('button',{name:'목적지 3 삭제'}))
  await user.click(screen.getByRole('button',{name:'경로 비교하기'}))
  expect(screen.getByRole('status')).toHaveTextContent('경로 비교 중')
  expect(screen.getByRole('button',{name:'비교 중…'})).toBeDisabled()
  expect(fetcher).toHaveBeenCalledWith('/api/route-comparisons', expect.objectContaining({method:'POST',
    body: expect.stringContaining('"id":"yeouido"')}))
  finish(respond([yeouido,hongdae]))
  await screen.findByRole('heading',{name:'비교 결과'})
  const cards = () => screen.getAllByRole('article')
  expect(cards()[0]).toHaveTextContent('홍대입구역')
  await user.click(within(cards()[0]).getByRole('button'))
  const detail = () => screen.getByRole('region',{name:'홍대입구역 상세 경로'})
  expect(detail()).toHaveTextContent('서울역 → 홍대입구역')
  await user.click(screen.getByRole('button',{name:'환승 적은 순'}))
  expect(cards()[0]).toHaveTextContent('여의도역')
  expect(detail()).toHaveTextContent('샘플 지하철')
  await user.click(within(cards()[0]).getByRole('button'))
  expect(screen.getByRole('region',{name:'여의도역 상세 경로'})).toHaveTextContent('샘플 버스')
  expect(screen.queryByRole('region',{name:'홍대입구역 상세 경로'})).toBeNull()
  expect(fetcher).toHaveBeenCalledTimes(1)
})

it('keeps successful cards usable alongside no-route and timeout statuses', async () => {
  const user = userEvent.setup()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond([hongdae,failure('no-route','NO_ROUTE'),failure('timeout','UPSTREAM_TIMEOUT')])))
  render(<App/>)
  await user.selectOptions(screen.getByLabelText('목적지 2 목록에서 선택'),'no-route')
  await user.selectOptions(screen.getByLabelText('목적지 3 목록에서 선택'),'timeout')
  await user.click(screen.getByRole('button',{name:'경로 비교하기'}))
  expect(await screen.findByText('경로 없음')).toBeVisible()
  expect(screen.getByText('응답 시간 초과')).toBeVisible()
  await user.click(within(screen.getByRole('article')).getByRole('button'))
  expect(screen.getByRole('region',{name:'홍대입구역 상세 경로'})).toBeVisible()
})

it('prevents duplicates, incomplete submissions and adding more than five candidates', async () => {
  const user = userEvent.setup()
  const fetcher = vi.fn()
  vi.stubGlobal('fetch',fetcher)
  render(<App/>)
  expect(within(screen.getByLabelText('목적지 1 목록에서 선택')).getByRole('option',{name:'서울역'})).toBeDisabled()
  await user.click(screen.getByRole('button',{name:'목적지 추가'}))
  await user.click(screen.getByRole('button',{name:'목적지 추가'}))
  expect(screen.queryByRole('button',{name:'목적지 추가'})).toBeNull()
  await user.click(screen.getByRole('button',{name:'경로 비교하기'}))
  expect(screen.getByRole('alert')).toHaveTextContent('모두 선택')
  expect(fetcher).not.toHaveBeenCalled()
})

it('keeps input order on exact ties and puts missing metrics last at their tie-breaker', () => {
  const missing = {...hongdae, transferCount: null}
  const noWalk = {...hongdae, walkSeconds: null}
  const tie = {...hongdae, destinationId: 'tie'}
  for (const sort of ['duration','transfers'] as const)
    expect(ranked([missing,noWalk,tie,hongdae],sort)).toEqual([tie,hongdae,noWalk,missing])
})

it('labels Kakao results and displays missing details without inventing time or stop names', async () => {
  const user = userEvent.setup()
  const summary: Result = { ...yeouido, provider: 'KAKAO', transferCount: null, walkSeconds: null, legs: [] }
  const partial: Result = { ...hongdae, provider: 'KAKAO', legs: [
    { mode: 'WALK', lineName: null, from: null, to: '환승 정류장', durationSeconds: null },
  ] }
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond([summary, partial])))
  render(<App/>)
  await user.click(screen.getByRole('button',{name:'목적지 3 삭제'}))
  await user.click(screen.getByRole('button',{name:'경로 비교하기'}))
  expect(await screen.findByText('카카오맵')).toBeVisible()
  expect(screen.queryByText('샘플 경로 · 실제 교통정보가 아닙니다')).toBeNull()
  await user.click(screen.getByRole('button',{name:/여의도역.*환승 정보 없음/}))
  expect(screen.getByText('상세 구간 정보 없음')).toBeVisible()
  await user.click(screen.getByRole('button',{name:/홍대입구역.*환승/}))
  const detail = screen.getByRole('region',{name:'홍대입구역 상세 경로'})
  expect(detail).toHaveTextContent('정보 없음 → 환승 정류장')
  expect(within(detail).getByText('정보 없음',{exact:true})).toBeVisible()
})

it('compares the coordinates selected from a name search and keeps the destination label', async () => {
  const user = userEvent.setup()
  const place = {id:'kakao:42',name:'검색 장소',lng:127.021,lat:37.54}
  const fetcher = vi.fn().mockResolvedValueOnce(new Response(JSON.stringify({places:[{...place,address:'서울 합성로'}]})))
    .mockResolvedValueOnce(respond([{...hongdae,destinationId:place.id,provider:'KAKAO'},yeouido]))
  vi.stubGlobal('fetch',fetcher)
  render(<App/>)
  await user.click(screen.getByRole('button',{name:'목적지 3 삭제'}))
  await user.clear(screen.getByLabelText('목적지 1 검색어'))
  await user.type(screen.getByLabelText('목적지 1 검색어'),'도서관')
  await user.click(screen.getByRole('button',{name:'조회'}))
  await user.click(await screen.findByRole('button',{name:'검색 장소 서울 합성로'}))
  await user.click(screen.getByRole('button',{name:'경로 비교하기'}))
  expect(JSON.parse(fetcher.mock.calls[1][1].body).destinations[0]).toEqual(place)
  await user.click(await screen.findByRole('button',{name:/검색 장소.*샘플 지하철/}))
  expect(screen.getByRole('region',{name:'검색 장소 상세 경로'})).toBeVisible()
})

it('keeps map marker, card and failure selection in sync through sorting', async () => {
  const user = userEvent.setup()
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue(respond([hongdae,yeouido,failure('gangnam','NO_ROUTE')])))
  render(<App/>)
  await user.click(screen.getByRole('button',{name:'경로 비교하기'}))
  const marker = await screen.findByRole('button',{name:'홍대입구역 위치'})
  await user.click(marker)
  expect(screen.getByRole('region',{name:'홍대입구역 상세 경로'})).toBeVisible()
  await user.click(screen.getByRole('button',{name:'환승 적은 순'}))
  expect(marker).toHaveAttribute('aria-pressed','true')
  await user.click(screen.getByRole('button',{name:/여의도역.*샘플 버스/}))
  expect(screen.getByRole('button',{name:'여의도역 위치'})).toHaveAttribute('aria-pressed','true')
  await user.click(screen.getByRole('button',{name:'강남역 위치'}))
  expect(screen.getByRole('button',{name:'강남역'})).toHaveAttribute('aria-pressed','true')
  expect(screen.queryByRole('region',{name:'여의도역 상세 경로'})).toBeNull()
})

const matches = (places: object[]) => new Response(JSON.stringify({provider: 'MOCK', places}))

it('compares the chosen branch of a same-name place and invalidates edits before another POST', async () => {
  const user = userEvent.setup()
  const cafe = {id:'west',name:'샘플카페',lng:126.92,lat:37.55}
  const address = '서울 마포구 서교동 340'
  const fetcher = vi.fn()
    .mockResolvedValueOnce(matches([{...cafe,id:'east',lng:127.05,address:'서울 강남구 테헤란로'},
      {...cafe,address}]))
    .mockResolvedValueOnce(respond([hongdae,yeouido]))
  vi.stubGlobal('fetch', fetcher)
  render(<App/>)
  const origin = screen.getByRole('textbox',{name:'출발지 검색어'})
  await user.clear(origin)
  await user.type(origin,'샘플카페{enter}')
  await user.click(await screen.findByRole('button',{name:'샘플카페 '+address}))
  expect(screen.getByText(address)).toBeVisible()
  const submit = screen.getByRole('button',{name:'경로 비교하기'})
  await user.click(submit)
  expect(JSON.parse(fetcher.mock.calls[1][1].body).origin).toEqual(cafe)
  await screen.findByRole('heading',{name:'비교 결과'})
  await user.type(origin,'2')
  await user.click(submit)
  expect(screen.queryByRole('heading',{name:'비교 결과'})).toBeNull()
  expect(screen.getByRole('alert')).toHaveTextContent('모두 선택')
  await user.selectOptions(screen.getByLabelText('출발지 목록에서 선택'),'seoul')
  await user.type(screen.getByLabelText('목적지 2 검색어'),'2')
  await user.click(submit)
  expect(screen.getByRole('alert')).toHaveTextContent('모두 선택')
  expect(fetcher).toHaveBeenCalledTimes(2)
})

it.each([200,502])('ignores a superseded search resolving with HTTP %s', async status => {
  const user = userEvent.setup()
  let resolveOld!: (value: Response) => void
  const fetcher = vi.fn()
    .mockImplementationOnce(() => new Promise<Response>(resolve => { resolveOld = resolve }))
    .mockResolvedValueOnce(matches([{id:'new',name:'새 장소',lng:126.92,lat:37.55,address:'서울 도로'}]))
  vi.stubGlobal('fetch',fetcher)
  render(<App/>)
  const input = screen.getByLabelText('목적지 1 검색어')
  await user.clear(input)
  await user.type(input,'이전{enter}')
  expect(screen.getByRole('status')).toHaveTextContent('검색 중')
  await user.clear(input)
  await user.type(input,'다음{enter}')
  expect(await screen.findByRole('button',{name:'새 장소 서울 도로'})).toBeVisible()
  await act(async () => resolveOld(status === 200 ? matches([]) : new Response(null,{status})))
  expect(screen.queryByRole('status')).toBeNull()
  expect(screen.getByRole('button',{name:'새 장소 서울 도로'})).toBeVisible()
})

it('keeps a draft on its own row after removing a sibling and distinguishes empty results from errors', async () => {
  const user = userEvent.setup()
  const fetcher = vi.fn().mockResolvedValueOnce(matches([])).mockResolvedValueOnce(new Response(null,{status:502}))
  vi.stubGlobal('fetch',fetcher)
  render(<App/>)
  await user.clear(screen.getByLabelText('목적지 2 검색어'))
  await user.type(screen.getByLabelText('목적지 2 검색어'),'강남대로')
  await user.selectOptions(screen.getByLabelText('목적지 2 검색 유형'),'address')
  await user.click(screen.getByLabelText('목적지 1 삭제'))
  expect(screen.getByLabelText('목적지 1 검색어')).toHaveValue('강남대로')
  await user.click(screen.getByRole('button',{name:'조회'}))
  expect(await screen.findByText('검색 결과 없음')).toBeVisible()
  const url = new URL(fetcher.mock.calls[0][0], 'http://localhost')
  expect(url.searchParams.get('type')).toBe('address')
  expect(url.searchParams.get('query')).toBe('강남대로')
  await user.click(screen.getByRole('button',{name:'조회'}))
  expect(await screen.findByText('장소를 검색할 수 없습니다.')).toBeVisible()
  expect(screen.queryByText('검색 결과 없음')).toBeNull()
})

it('changes the displayed route locally while ranking destinations by their representatives', async () => {
  const user = userEvent.setup()
  const alternative = {
    durationSeconds: 2400, transferCount: null, walkSeconds: 300,
    legs: [{ mode: 'BUS' as const, lineName: '대안 급행', from: '대안 승차장', to: '대안 하차장', durationSeconds: 2100 }],
  }
  const fetcher = vi.fn().mockResolvedValue(respond([
    {...hongdae, alternatives: [alternative]}, {...yeouido, alternatives: []}, failure('gangnam', 'NO_ROUTE'),
  ]))
  vi.stubGlobal('fetch', fetcher)
  render(<App/>)
  await user.click(screen.getByRole('button', {name:'경로 비교하기'}))
  const first = (await screen.findAllByRole('article'))[0]
  const toggle = within(first).getByRole('button')
  await user.click(toggle)
  await user.selectOptions(within(first).getByLabelText('경로 선택'), '1')
  expect(first).toHaveTextContent('총 40분 · 환승 정보 없음 · 도보 5분')
  expect(first).toHaveTextContent('대안 승차장 → 대안 하차장')
  expect(screen.getAllByRole('article')[0]).toBe(first)
  await user.click(toggle)
  await user.click(toggle)
  expect(within(first).getByLabelText('경로 선택')).toHaveValue('1')
  await user.click(screen.getByRole('button', {name:'환승 적은 순'}))
  expect(screen.getAllByRole('article')[1]).toBe(first)
  await user.click(within(screen.getAllByRole('article')[0]).getByRole('button'))
  expect(screen.queryByLabelText('경로 선택')).toBeNull()
  expect(screen.getByText('경로 없음')).toBeVisible()
  expect(fetcher).toHaveBeenCalledTimes(1)
})
