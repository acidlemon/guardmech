import { test, expect } from './helpers'

const pages = [
  { link: 'Home', path: 'home', heading: 'Home' },
  { link: 'Principal List', path: 'principals', heading: 'Principal List' },
  { link: 'Mapping Rules', path: 'mapping_rules', heading: 'Mapping Rule List' },
  { link: 'Group List', path: 'groups', heading: 'Group List' },
  { link: 'Role List', path: 'roles', heading: 'Role List' },
  { link: 'Permission List', path: 'permissions', heading: 'Permission List' },
]

test('the admin root opens Home', async ({ page, baseURL }) => {
  await page.goto('')
  await expect(page).toHaveURL(`${baseURL}home`)
  await expect(page.getByRole('heading', { name: 'Guardmech Control Panel' })).toBeVisible()
})

test('/guardmech/ redirects to the admin page', async ({ page, baseURL }) => {
  await page.goto('../')
  await expect(page).toHaveURL(`${baseURL}home`)
})

test('the menu moves between pages without reloading', async ({ page, baseURL }) => {
  await page.goto('home')
  await page.evaluate(() => { (window as unknown as { kept: boolean }).kept = true })
  for (const { link, path, heading } of [...pages].reverse()) {
    await page.getByRole('navigation').getByRole('link', { name: link, exact: true }).click()
    await expect(page).toHaveURL(baseURL + path)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
  }
  expect(await page.evaluate(() => (window as unknown as { kept?: boolean }).kept)).toBe(true)
})

for (const { path, heading } of pages) {
  test(`/${path} opens directly`, async ({ page, baseURL }) => {
    await page.goto(path)
    await expect(page).toHaveURL(baseURL + path)
    await expect(page.getByRole('heading', { name: heading, exact: true })).toBeVisible()
  })
}

test('scripts, styles and API calls stay under the mount path', async ({ page, baseURL }) => {
  const seen: { type: string; url: string; status: number; contentType: string }[] = []
  page.on('response', res => seen.push({
    type: res.request().resourceType(),
    url: res.url(),
    status: res.status(),
    contentType: res.headers()['content-type'] ?? '',
  }))
  await page.goto('groups')
  await expect(page.getByRole('table')).toBeVisible()

  const scripts = seen.filter(r => r.type === 'script')
  const styles = seen.filter(r => r.type === 'stylesheet')
  const apis = seen.filter(r => r.url.includes('/api/'))
  expect(scripts.length).toBeGreaterThan(0)
  expect(styles.length).toBeGreaterThan(0)
  expect(apis.length).toBeGreaterThan(0)

  for (const r of [...scripts, ...styles, ...apis]) expect(r.status, r.url).toBe(200)
  for (const r of scripts) expect(r.contentType, r.url).toContain('javascript')
  for (const r of styles) expect(r.contentType, r.url).toContain('text/css')
  for (const r of [...scripts, ...styles]) expect(r.url.startsWith(baseURL!), r.url).toBe(true)
  const apiURL = new URL('../api/', baseURL).href
  for (const r of apis) expect(r.url.startsWith(apiURL), r.url).toBe(true)
})

test('Bootstrap and component styles are applied', async ({ page }) => {
  await page.goto('groups')
  await expect(page.getByRole('button', { name: 'Create New' })).toHaveCSS('background-color', 'rgb(13, 110, 253)')
  await expect(page.locator('header.header')).toHaveCSS('background-color', 'rgb(248, 248, 248)')
})
