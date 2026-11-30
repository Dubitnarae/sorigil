import { expect, test } from '@playwright/test'

test('홈에서 두 번 눌러 하울링 조치 화면에 닿는다', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: '지금 문제 생겼어요' }).click()
  await page.getByRole('link', { name: /하울링/ }).click()
  await expect(page.getByText('이렇게 해 보세요')).toBeVisible()
  await expect(page.getByText(/페이더를 살짝 내리세요/)).toBeVisible()
})

test('초성으로 증상을 찾는다', async ({ page }) => {
  await page.goto('./#/trouble')
  await page.getByLabel('증상 찾기').fill('ㅎㅇㄹ')
  await expect(page.getByRole('link', { name: /하울링/ })).toBeVisible()
  await expect(page.getByRole('link', { name: /소리가 안 나요/ })).toHaveCount(0)
})

test('체크 도중 앱을 닫았다 열어도 체크 상태가 남는다', async ({ page }) => {
  await page.goto('./#/check?service=sunday')
  const item = page.getByRole('button', { name: /X32 전원을 켜고/ })
  await item.click()
  await expect(item).toHaveAttribute('aria-pressed', 'true')
  await page.reload()
  await expect(page.getByRole('button', { name: /X32 전원을 켜고/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
})

test('360px 폭에서 가로로 넘치지 않는다', async ({ page }) => {
  for (const path of [
    './',
    './#/check',
    './#/trouble',
    './#/trouble/howling',
    './#/gear',
    './#/eq?src=말씀&sym=voice-muddy',
    './#/glossary',
  ]) {
    await page.goto(path)
    const width = await page.evaluate<number>('document.documentElement.scrollWidth')
    expect(width, path).toBeLessThanOrEqual(360)
  }
})
