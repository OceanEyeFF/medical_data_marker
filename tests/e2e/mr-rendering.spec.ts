import { test, expect, _electron as electron } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import fsPromises from 'fs/promises';
import { fileURLToPath } from 'url';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const repoRoot = path.resolve(__dirname, '../..');
const fixtureRoot = path.resolve(__dirname, 'fixtures', 'mr-case');

test.describe('MR DICOM 渲染', () => {
  test('加载MR DICOM并渲染到Canvas', async ({}, testInfo) => {
    const consoleErrors: string[] = [];
    const env = { ...process.env };
    delete env.ELECTRON_RUN_AS_NODE;

    const app = await electron.launch({
      args: [repoRoot],
      env: {
        ...env,
        NODE_ENV: 'production'
      }
    });

    try {
      const page = await app.firstWindow();

      page.on('console', (message) => {
        if (message.type() === 'error') {
          consoleErrors.push(message.text());
        }
      });
      page.on('pageerror', (error) => {
        consoleErrors.push(error.message);
      });

      await page.getByText('医疗数据标记工具').waitFor({ timeout: 30_000 });

      const manualToggle = page.locator('button', { hasText: '手动输入' });
      if (await manualToggle.count()) {
        await manualToggle.first().click();
      }

      const pathInput = page.getByPlaceholder('请输入目录路径，例如: /home/user/DICOM');
      await pathInput.fill(fixtureRoot);
      await page.getByRole('button', { name: '确认' }).click();

      await page.getByRole('button', { name: '扫描目录' }).click();

      const modalityHeader = page.getByText('磁共振成像 (MR)');
      await modalityHeader.waitFor({ timeout: 30_000 });
      await modalityHeader.click();

      const caseItem = page.getByText('Case_001');
      await caseItem.waitFor({ timeout: 30_000 });

      const initStart = Date.now();
      await caseItem.click();

      const viewer = page.locator('.dicom-viewer');
      await viewer.waitFor({ timeout: 60_000 });

      const canvas = viewer.locator('canvas').first();
      await canvas.waitFor({ timeout: 60_000 });

      const loadingText = page.locator('text=正在加载DICOM图像...');
      if (await loadingText.count()) {
        await loadingText.waitFor({ state: 'hidden', timeout: 60_000 });
      }

      const initDuration = Date.now() - initStart;
      const memoryUsed = await page.evaluate(() => {
        const memory = (performance as any).memory;
        return memory?.usedJSHeapSize ?? null;
      });

      const screenshot = await viewer.screenshot();
      const snapshotPath = testInfo.snapshotPath('mr-rendering.png');
      await fsPromises.mkdir(path.dirname(snapshotPath), { recursive: true });
      if (!fs.existsSync(snapshotPath)) {
        await fsPromises.writeFile(snapshotPath, screenshot);
      }

      expect(screenshot).toMatchSnapshot('mr-rendering.png');

      expect(initDuration).toBeGreaterThan(0);
      expect(consoleErrors).toEqual([]);

      testInfo.attach('performance-metrics', {
        body: JSON.stringify({ initDuration, memoryUsed }, null, 2),
        contentType: 'application/json'
      });
    } finally {
      await app.close();
    }
  });
});
