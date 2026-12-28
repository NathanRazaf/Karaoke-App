import { defineConfig, devices } from '@playwright/test';

// "npm run e2e". Needs MongoDB on this computer and the backend's .venv next door.
const python = process.platform === 'win32' ? 'Scripts/python.exe' : 'bin/python';

export default defineConfig({
    testDir: 'e2e',
    fullyParallel: true,
    workers: 5,
    expect: { timeout: 10_000 }, // the first pages are slow while everything starts
    timeout: 30_000,
    use: { baseURL: 'http://127.0.0.1:4175', locale: 'en-CA' }, // add --trace on to look into a failure
    projects: [
        { name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 980 } } },
        { name: 'iphone', use: { ...devices['iPhone 15'] } },
    ],
    webServer: [
        {
            command: `"../Karaoke-App-Backend-V2/.venv/${python}" e2e/backend.py`,
            url: 'http://127.0.0.1:5055/health', env: { PORT: '5055' }, stderr: 'ignore'
        },
        {
            command: 'npx vite build --outDir node_modules/.e2e && npx vite preview --outDir node_modules/.e2e --port 4175 --strictPort --host 127.0.0.1',
            url: 'http://127.0.0.1:4175', env: { BACKEND: 'http://127.0.0.1:5055' }
        },
    ],
});
