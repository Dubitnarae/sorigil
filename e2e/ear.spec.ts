import { expect, test } from '@playwright/test'

test('귀 훈련: 소리를 듣고 대역을 고르면 맞았는지 알려 준다', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: '귀 훈련' }).click()
  await page.getByRole('button', { name: '바뀐 소리' }).click()
  await expect(page.getByRole('button', { name: '바뀐 소리' })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await page.getByRole('button', { name: /Hz$/ }).first().click()
  await expect(page.getByRole('status')).toContainText(/맞았어요|정답은/)
  await expect(page.getByText('맞힌 수')).toContainText('/ 1')
  await page.getByRole('button', { name: '다음 문제' }).click()
  await page.getByRole('button', { name: '멈추기' }).click()
})
