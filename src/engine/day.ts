// 날짜·예배 고르기(React 없이 쓰는 순수 함수)

/** 기기 시간대 기준 'YYYY-MM-DD'. 체크 상태를 같은 날끼리 묶는 열쇠로 쓴다. */
export function localDate(d: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0')
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`
}

/** 오늘 요일과 같은 예배, 없으면 첫 예배 */
export function suggestService<T extends { weekday: number }>(services: T[], d: Date): T {
  return services.find((s) => s.weekday === d.getDay()) ?? services[0]
}
