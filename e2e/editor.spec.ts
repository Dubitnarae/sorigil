import { expect, test } from '@playwright/test'
import { readFileSync } from 'node:fs'

test('리더가 체크리스트 항목 하나를 고쳐 YAML 로 내보낸다', async ({ page }) => {
  await page.goto('./')
  await page.getByRole('link', { name: '콘텐츠 편집' }).click()
  await page.getByLabel('고칠 파일').selectOption('checklists/sunday-before.yaml')
  const box = page.getByLabel('YAML 내용')
  const text = await box.inputValue()
  await box.fill(
    text.replace(
      '뮤트 그룹 버튼이 모두 꺼져 있는지 본다',
      '뮤트 그룹 버튼 6개가 모두 꺼져 있는지 본다',
    ),
  )
  await expect(page.getByRole('status')).toHaveText('검사 통과')
  await expect(page.getByRole('listitem').filter({ hasText: '뮤트 그룹 버튼 6개가' })).toBeVisible() // 미리보기

  const dl = page.waitForEvent('download')
  await page.getByRole('button', { name: 'YAML 내보내기' }).click()
  const d = await dl
  expect(d.suggestedFilename()).toBe('sunday-before.yaml')
  expect(readFileSync(await d.path(), 'utf8')).toContain('뮤트 그룹 버튼 6개가')

  // 틀리게 고치면 한국어로 알리고 내보내기를 막는다
  await box.fill(text.replace('id: power-amp', 'id: power-mixer'))
  await expect(page.getByRole('status')).toContainText("항목 id 'power-mixer'가 겹칩니다")
  await expect(page.getByRole('button', { name: 'YAML 내보내기' })).toBeDisabled()
})
