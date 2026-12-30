import { attach, createItem, expect, openItem, openModal, row, submitModal, test, unique } from './helpers'

const kinds = [
  { kind: 'Permission', list: 'permissions' },
  { kind: 'Role', list: 'roles' },
  { kind: 'Group', list: 'groups' },
]

for (const { kind, list } of kinds) {
  test(`create, view and delete a ${kind.toLowerCase()}`, async ({ page, baseURL }) => {
    const name = unique(kind.toLowerCase())
    await createItem(page, list, name, '日本語の説明 & <b>記号</b>')
    await openItem(page, name, `${kind} Information`)
    await expect(row(page, 'Description').filter({ hasText: '日本語の説明 & <b>記号</b>' })).toBeVisible()

    // Detail pages must also survive a reload.
    await page.reload()
    await expect(row(page, name)).toBeVisible()

    await submitModal(page, `Delete This ${kind}`, 'Yes, Delete')
    await expect(page).toHaveURL(baseURL + list)
    await expect(page.getByRole('table')).toBeVisible()
    await expect(row(page, name)).toHaveCount(0)
  })
}

test('cancelling a deletion keeps the item', async ({ page }) => {
  const name = unique('group')
  await createItem(page, 'groups', name)
  await openItem(page, name, 'Group Information')
  await submitModal(page, 'Delete This Group', 'Cancel')
  await page.goto('groups')
  await expect(row(page, name)).toBeVisible()
})

test('create, view and delete a principal', async ({ page, baseURL }) => {
  const name = unique('principal')
  await createItem(page, 'principals', name)
  await row(page, name).getByRole('button', { name: 'View' }).click()
  await expect(page.getByRole('heading', { name: 'Principal Information' })).toBeVisible()
  for (const text of ['No authorization information.', 'No API keys.', 'No groups.', 'No roles.', 'No permissions.']) {
    await expect(page.getByText(text)).toBeVisible()
  }

  await submitModal(page, 'Delete This Principal', 'Yes, Delete')
  await expect(page).toHaveURL(`${baseURL}principals`)
  await expect(page.getByRole('table')).toBeVisible()
  await expect(row(page, name)).toHaveCount(0)
})

test('the owner principal shows its login and inherited permissions', async ({ page }) => {
  await page.goto('principals')
  await row(page, 'E2E Owner').getByRole('button', { name: 'View' }).click()
  await expect(row(page, 'Issuer')).toContainText('accounts.google.com')
  await expect(row(page, 'Subject')).toContainText('e2e-owner-subject')
  await expect(row(page, 'Email')).toContainText('owner@example.com')
  await expect(page.getByRole('cell', { name: /^from / }).first()).toBeVisible()
})

test('permissions reach a principal through a role and a group', async ({ page }) => {
  const permission = unique('permission')
  const role = unique('role')
  const group = unique('group')
  const principal = unique('principal')

  await createItem(page, 'permissions', permission)

  await createItem(page, 'roles', role)
  await openItem(page, role, 'Role Information')
  await attach(page, 'Permission', permission)
  await expect(row(page, permission)).toBeVisible()

  await createItem(page, 'groups', group)
  await openItem(page, group, 'Group Information')
  await attach(page, 'Role', role)
  await expect(row(page, permission)).toContainText(`from ${role}`)

  // An attached role cannot be picked twice.
  const dialog = await openModal(page, 'Attach Role')
  await expect(dialog.getByRole('option', { name: role })).toBeDisabled()
  await dialog.getByRole('button', { name: 'Close' }).last().click()
  await expect(dialog).toBeHidden()

  await createItem(page, 'principals', principal)
  await row(page, principal).getByRole('button', { name: 'View' }).click()
  await attach(page, 'Group', group)
  await expect(page.getByRole('cell', { name: `from ${group}` })).toBeVisible()
  await expect(page.getByRole('cell', { name: `from ${role}` })).toBeVisible()

  await page.getByRole('button', { name: 'Detach' }).click()
  await expect(page.getByText('No groups.')).toBeVisible()
  await expect(page.getByText('No permissions.')).toBeVisible()

  await attach(page, 'Role', role)
  await expect(page.getByRole('cell', { name: `from ${role}` })).toBeVisible()
  await page.getByRole('button', { name: 'Detach' }).click()
  await expect(page.getByText('No roles.')).toBeVisible()
})

test('detach a permission from a role and a role from a group', async ({ page }) => {
  const permission = unique('permission')
  const role = unique('role')
  const group = unique('group')
  await createItem(page, 'permissions', permission)
  await createItem(page, 'roles', role)
  await createItem(page, 'groups', group)

  await openItem(page, group, 'Group Information')
  await attach(page, 'Role', role)
  await page.getByRole('button', { name: 'Detach' }).click()
  await expect(page.getByText('No roles.')).toBeVisible()

  await page.goto('roles')
  await openItem(page, role, 'Role Information')
  await attach(page, 'Permission', permission)
  await page.getByRole('button', { name: 'Detach' }).click()
  await expect(page.getByText('No attached permissions.')).toBeVisible()
})
