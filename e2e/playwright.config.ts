import { defineConfig, devices } from '@playwright/test'

// guardmech always listens on 2989, so the mounted and unmounted setups run one after the other.
const mountPath = process.env.E2E_MOUNT_PATH ?? ''
const adminURL = `http://localhost:2989${mountPath}/guardmech/admin/`

export default defineConfig({
  testDir: './tests',
  // Tests share one server and one database, so each test must create its own items (see unique()).
  fullyParallel: true,
  workers: 2,
  forbidOnly: !!process.env.CI,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 30_000,
  use: {
    baseURL: adminURL,
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'] } }],
  webServer: {
    command: './run-server.sh',
    url: adminURL,
    timeout: 300_000,
    reuseExistingServer: false,
    env: {
      GUARDMECH_MOUNT_PATH: mountPath,
      GUARDMECH_SIGNATURE_KEY: 'e2e-signature-key',
      GUARDMECH_CRYPTO_KEY: '0123456789abcdef0123456789abcdef',
      GUARDMECH_CLIENT_ID: 'e2e-client-id',
      GUARDMECH_CLIENT_SECRET: 'e2e-client-secret',
      GUARDMECH_REDIRECT_URL: 'http://localhost:2989/auth/callback',
      GUARDMECH_DB_HOST: process.env.E2E_DB_HOST ?? '127.0.0.1',
      GUARDMECH_DB_PORT: process.env.E2E_DB_PORT ?? '13306',
      GUARDMECH_DB_USER: process.env.E2E_DB_USER ?? 'root',
      GUARDMECH_DB_PASSWORD: process.env.E2E_DB_PASSWORD ?? 'guardmech',
      GUARDMECH_DB_NAME: 'guardmech_e2e_test',
    },
  },
})
