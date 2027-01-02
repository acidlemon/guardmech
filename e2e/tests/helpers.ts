import { randomUUID } from 'node:crypto'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
import { test as base, expect, type Locator, type Page } from '@playwright/test'

type Role = 'owner' | 'nobody'

const session = () => JSON.parse(readFileSync(join(__dirname, '../.runtime/session.json'), 'utf8'))

/** Every test starts logged in as `role` and fails when the page throws. */
export const test = base.extend<{ role: Role; pageErrors: Error[] }>({
  role: ['owner', { option: true }],
  context: async ({ context, role, baseURL }, use) => {
    const s = session()
    await context.addCookies([{ name: s.cookieName, value: s[role], url: new URL(baseURL!).origin, httpOnly: true }])
    await use(context)
  },
  pageErrors: [async ({ page }, use) => {
    const errors: Error[] = []
    page.on('pageerror', e => errors.push(e))
    await use(errors)
    expect(errors, 'uncaught errors in the page').toEqual([])
  }, { auto: true }],
})

export { expect }

/** A name no other test uses, including those in the other workers. */
export const unique = (prefix: string) => `${prefix}-${randomUUID().slice(0, 8)}`

export const row = (page: Page, text: string) => page.getByRole('row').filter({ hasText: text })

/**
 * Opens a modal with its button and waits for the end of the opening animation,
 * because Bootstrap ignores requests to close the modal until then.
 */
export async function openModal(page: Page, button: string) {
  const shown = await page.evaluateHandle(() => {
    const event = new Promise(resolve => document.addEventListener('shown.bs.modal', resolve, { once: true }))
    return { event }
  })
  await page.getByRole('button', { name: button, exact: true }).click()
  await shown.evaluate(async ({ event }) => { await event })
  return page.getByRole('dialog')
}

/** Opens a modal, runs `fill` in it and presses `confirm`. */
export async function submitModal(page: Page, open: string, confirm: string, fill?: (dialog: Locator) => Promise<void>) {
  const dialog = await openModal(page, open)
  await fill?.(dialog)
  await dialog.getByRole('button', { name: confirm, exact: true }).click()
  await expect(dialog).toBeHidden()
}

/** Creates an item on a list page and leaves the page there. */
export async function createItem(page: Page, list: string, name: string, description = `about ${name}`) {
  await page.goto(list)
  await submitModal(page, 'Create New', 'Save', async dialog => {
    await dialog.getByLabel('Name', { exact: true }).fill(name)
    await dialog.getByLabel('Description', { exact: true }).fill(description)
  })
  await expect(row(page, name)).toContainText(description)
}

export async function openItem(page: Page, name: string, heading: string) {
  await row(page, name).getByRole('button', { name: 'View' }).click()
  await expect(page.getByRole('heading', { name: heading })).toBeVisible()
  await expect(row(page, 'Name').filter({ hasText: name }).first()).toBeVisible()
}

export async function attach(page: Page, kind: 'Role' | 'Permission' | 'Group', name: string) {
  await submitModal(page, `Attach ${kind}`, 'Attach', async dialog => {
    await dialog.getByLabel(`${kind} List`).selectOption({ label: name })
  })
}
