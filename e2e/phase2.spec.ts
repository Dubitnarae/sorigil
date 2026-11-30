import { expect, test } from '@playwright/test'

test('EQ 지도: 소리 → 증상 → X32 조정값과 곡선', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: 'EQ 지도' }).click()
  await page.getByRole('button', { name: '말씀' }).click()
  await page.getByRole('button', { name: '웅웅거리고 답답해요' }).click()
  await page.getByLabel(/채널/).selectOption('1')
  await expect(
    page.getByText('1번 채널 SELECT → 이퀄라이저 LO MID → PEQ, 300Hz, -3dB, Q 1.4'),
  ).toBeVisible()
  await expect(page.getByRole('img', { name: '조정 전후 주파수 응답 곡선' })).toBeVisible()
  await expect(page.getByText(/이 값은 시작점이에요/)).toBeVisible()
})

test('본문 용어를 누르면 설명이 뜬다', async ({ page }) => {
  await page.goto('./#/trouble/howling')
  await page.getByRole('button', { name: '메인 LR' }).click()
  const sheet = page.getByRole('dialog', { name: '용어: 메인 LR' })
  await expect(sheet).toContainText('예배당 스피커로 나가는')
  await sheet.getByRole('button', { name: '닫기' }).click()
  await expect(sheet).toHaveCount(0)
})

test('용어 사전을 초성으로 찾는다', async ({ page }) => {
  await page.goto('./#/glossary')
  await page.getByLabel('용어 찾기').fill('ㅁㅌㄱㄹ')
  await expect(page.getByText('뮤트 그룹', { exact: true })).toBeVisible()
  await expect(page.getByText('페이더', { exact: true })).toHaveCount(0)
})
