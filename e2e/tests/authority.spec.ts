import { test, expect } from './helpers'

test('an owner can edit', async ({ page }) => {
  await page.goto('groups')
  await expect(page.getByText('You have owner permission of guardmech.')).toBeVisible()
  await expect(page.getByRole('button', { name: 'Create New' })).toBeVisible()
  await expect(page.getByRole('table')).toBeVisible()
})

test.describe('without permission', () => {
  test.use({ role: 'nobody' })

  test('nothing is listed or editable', async ({ page }) => {
    await page.goto('groups')
    await expect(page.getByText('You have no permission.')).toBeVisible()
    await expect(page.getByRole('button', { name: 'Create New' })).toHaveCount(0)
    await expect(page.getByRole('table')).toHaveCount(0)
  })
})
