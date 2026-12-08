import { defineConfig, devices } from '@playwright/test';
import { existsSync } from 'node:fs';
import { tmpdir } from 'node:os';
import path from 'node:path';
const systemChrome='/Applications/Google Chrome.app/Contents/MacOS/Google Chrome';
const executablePath=process.env.PLAYWRIGHT_CHROMIUM_EXECUTABLE_PATH || (process.platform==='darwin'&&existsSync(systemChrome)?systemChrome:undefined);
export default defineConfig({
  testDir:'./tests',timeout:60000,fullyParallel:false,forbidOnly:!!process.env.CI,
  retries:process.env.CI?1:0,workers:1,reporter:'list',
  use:{baseURL:'http://127.0.0.1:5183',trace:'retain-on-failure'},
  projects:[{name:'chromium',use:{...devices['Desktop Chrome'],launchOptions:{executablePath}}}],
  webServer:[
    {command:'../backend/mvnw -f ../backend/pom.xml spring-boot:run',
      url:'http://127.0.0.1:18081/api/v1/health',timeout:120000,reuseExistingServer:false,
      env:{PORT:'18081',SERVER_ADDRESS:'127.0.0.1',DEBUG:'false',VEIL_CORS_ALLOWED_ORIGINS:'http://127.0.0.1:5183',SQLITE_DB_PATH:path.join(tmpdir(),`veil-e2e-${process.pid}.db`)}},
    {command:'npm run dev -- --port 5183 --strictPort',url:'http://127.0.0.1:5183',timeout:60000,
      reuseExistingServer:false,env:{VITE_API_PROXY_TARGET:'http://127.0.0.1:18081'}},
  ],
});
