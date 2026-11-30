import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test('체크 완료 → 기록 → 카톡 보고문 공유, 홈에 다음 사람에게', async ({ page }) => {
  // 공유 창 대신 받은 글을 적어 둔다
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'share', {
      value: async (d: { text: string }) =>
        ((globalThis as unknown as { shared: string }).shared = d.text),
    })
  })
  page.on('dialog', (d) => d.accept()) // 필수 항목이 남았다는 경고
  await page.goto('./#/check?service=sunday')
  await page.getByRole('button', { name: /X32 전원을 켜고/ }).click()
  await page.getByRole('button', { name: '다 했어요' }).click()
  await page.getByLabel('담당자 이름').fill('김OO')
  await page.getByLabel(/특이사항/).fill('2번 무선마이크 배터리 교체')
  await page.getByLabel(/다음 사람에게/).fill('AUX2 케이블 접촉 불량')
  await page.getByRole('button', { name: '기록하고 보고문 만들기' }).click()
  await page.getByRole('button', { name: '카톡으로 보고하기' }).click()
  const shared = await page.evaluate(() => (globalThis as unknown as { shared: string }).shared)
  expect(shared).toMatch(
    /^\[소리길\] .+ 주일예배 준비 완료 – 담당 김OO\n체크 1\/6\n특이사항: 2번 무선마이크 배터리 교체\n다음 사람에게: AUX2 케이블 접촉 불량$/,
  )

  await page.goto('./')
  await expect(page.getByText('AUX2 케이블 접촉 불량')).toBeVisible()
  await page.goto('./#/settings')
  await expect(page.getByLabel(/담당자 이름/)).toHaveValue('김OO')
})

test('문제 해결이 끝나면 저절로 기록된다', async ({ page }) => {
  await page.goto('./#/trouble/howling')
  await page.getByRole('button', { name: '내렸어요' }).click()
  await page.getByRole('button', { name: '해결됐어요' }).click()
  await page.goto('./#/records')
  await expect(page.getByText(/하울링이 나요.+ – 해결/)).toBeVisible()
})

test('내보낸 기록을 다른 기기에서 가져오면 그대로 보인다', async ({ page, browser }) => {
  await page.goto('./#/records')
  await page.getByLabel('다음 사람에게 메모').fill('예비 건전지 두 개 남음')
  await page.getByRole('button', { name: '메모 남기기' }).click()
  await expect(page.getByText('예비 건전지 두 개 남음')).toBeVisible()
  const dl = page.waitForEvent('download')
  await page.getByRole('button', { name: 'JSON 내보내기' }).click()
  const file = await (await dl).path()

  const other = await browser.newPage() // 저장소가 비어 있는 새 기기
  other.on('dialog', (d) => d.accept())
  await other.goto('./#/records')
  await expect(other.getByText('기록이 없어요.')).toBeVisible()
  await other.getByLabel('JSON 가져오기').setInputFiles({
    name: 'backup.json',
    mimeType: 'application/json',
    buffer: readFileSync(file),
  })
  await expect(other.getByText('예비 건전지 두 개 남음')).toBeVisible()
  await other.close()
})

test('PIN 을 정하면 기록을 지울 때 PIN 을 묻는다', async ({ page }) => {
  const answers = ['1234', '0000', '1234'] // PIN 정하기, 틀린 PIN, 맞는 PIN
  page.on('dialog', (d) => (d.type() === 'prompt' ? d.accept(answers.shift()) : d.accept()))
  await page.goto('./#/settings')
  await page.getByRole('button', { name: 'PIN 정하기' }).click()
  await expect(page.getByRole('button', { name: 'PIN 바꾸기' })).toBeVisible()
  await expect(page.getByText(/실수로 지우는 것을 막는 용도/)).toBeVisible()

  await page.goto('./#/records')
  await page.getByLabel('다음 사람에게 메모').fill('지울 메모')
  await page.getByRole('button', { name: '메모 남기기' }).click()
  await page.getByRole('button', { name: '지우기' }).click() // 틀린 PIN
  await expect(page.getByText('지울 메모')).toBeVisible()
  await page.getByRole('button', { name: '지우기' }).click() // 맞는 PIN
  await expect(page.getByText('지울 메모')).toHaveCount(0)
})
