import { createItem, expect, row, submitModal, test, unique } from './helpers'

const rules = [
  { type: 'Match exactly with Domain', input: 'Email Address Domain', detail: 'example.com', target: 'Group', list: 'groups' },
  { type: 'Match with Email Address', input: 'Email Address', detail: 'john@example.com', target: 'Role', list: 'roles' },
]

for (const { type, input, detail, target, list } of rules) {
  test(`create, view and delete a rule: ${type} to a ${target.toLowerCase()}`, async ({ page, baseURL }) => {
    const associated = unique(target.toLowerCase())
    const name = unique('rule')
    await createItem(page, list, associated)

    await page.goto('mapping_rules')
    await submitModal(page, 'Create New', 'Save', async dialog => {
      await dialog.getByLabel('Name', { exact: true }).fill(name)
      await dialog.getByLabel('Description', { exact: true }).fill('created by e2e')
      await dialog.getByLabel('Rule Type').selectOption({ label: type })
      await dialog.getByLabel(input, { exact: true }).fill(detail)
      await dialog.getByRole('radio', { name: target, exact: true }).check()
      await dialog.getByLabel('Candidate List').selectOption({ label: associated })
    })

    await row(page, name).getByRole('button', { name: 'View' }).click()
    await expect(page.getByRole('heading', { name: 'Mapping Rule Information' })).toBeVisible()
    await expect(row(page, name)).toBeVisible()
    await expect(page.getByRole('listitem').filter({ hasText: type })).toBeVisible()
    await expect(page.getByText(`match with ${detail}`)).toBeVisible()
    await expect(page.getByRole('heading', { name: `Associated ${target}` })).toBeVisible()
    await expect(row(page, associated).first()).toBeVisible()

    await submitModal(page, 'Delete This Mapping Rule', 'Yes, Delete')
    await expect(page).toHaveURL(`${baseURL}mapping_rules`)
    await expect(page.getByRole('button', { name: 'Create New' })).toBeVisible()
    await expect(row(page, name)).toHaveCount(0)
  })
}
