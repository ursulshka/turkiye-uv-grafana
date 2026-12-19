import { test, expect } from '@grafana/plugin-e2e';
import type { Page } from '@playwright/test';

// Uçtan uca (E2E) testler: gerçek Grafana'da panel açılır ve tarayıcıda denenir.
// Yerelde: `docker compose up -d` (bu klasörde) ve gerekirse `cd ../uv-live-server && npm start`, sonra `npm run e2e`.
// GitHub Actions'ta her push'ta çalışır (.github/workflows/e2e.yml).

async function openPanel({ gotoPanelEditPage, readProvisionedDashboard }: any) {
  const dashboard = await readProvisionedDashboard({ fileName: 'dashboard.json' });
  await gotoPanelEditPage({ dashboard, id: '1' });
}

/** İl merkezinin noktasına tıklar (nokta her zaman ilin içindedir; tıklama altındaki il alanına gider). */
async function clickProvince(page: Page, plate: number) {
  const dot = page.locator(`[data-testid="uvmap-relief"] [data-city-plate="${plate}"]`);
  await expect(dot).toBeVisible();
  const box = (await dot.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
}

test('iki geliştiricinin adı panelde görünür', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  await openPanel({ gotoPanelEditPage, readProvisionedDashboard });
  const developers = page.getByTestId('uvmap-developers');
  await expect(developers).toContainText('İlkim Dinç');
  await expect(developers).toContainText('Zeliha Ece Sancaklı');
});

test('örnek veriyle harita, saat ve lejant görünür', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  await openPanel({ gotoPanelEditPage, readProvisionedDashboard });
  await expect(page.getByTestId('uvmap-time')).toBeVisible();
  await expect(page.getByTestId('uvmap-legend')).toContainText('Çok Yüksek');
});

test('uyarı kartı görünür', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  await openPanel({ gotoPanelEditPage, readProvisionedDashboard });
  await expect(page.getByTestId('uvmap-alert')).toBeVisible();
});

test('kabartma (3D) varsayılan; 2D | 3D düğmesiyle değişir', async ({
  gotoPanelEditPage,
  readProvisionedDashboard,
  page,
}) => {
  await openPanel({ gotoPanelEditPage, readProvisionedDashboard });
  await expect(page.getByTestId('uvmap-relief')).toBeVisible();
  await expect(page.locator('[data-testid="uvmap-relief"] [data-testid="relief-city"]')).toHaveCount(81);
  await page.getByTestId('uvmap-view-toggle').getByLabel('2D', { exact: true }).click();
  await expect(page.getByTestId('uvmap-relief')).toHaveCount(0);
  await expect(page.getByTestId('uvmap-flat-zoom')).toBeVisible();
  await page.getByTestId('uvmap-view-toggle').getByLabel('3D', { exact: true }).click();
  await expect(page.getByTestId('uvmap-relief')).toBeVisible();
});

test('ile tıklayınca il kartı açılır, × ile tüm Türkiye', async ({
  gotoPanelEditPage,
  readProvisionedDashboard,
  page,
}) => {
  await openPanel({ gotoPanelEditPage, readProvisionedDashboard });
  await clickProvince(page, 42); // Konya
  const card = page.getByTestId('uvmap-focus');
  await expect(card).toContainText('Konya');
  await expect(page.getByTestId('relief-focused')).toHaveAttribute('data-plate', '42');
  await card.getByRole('button', { name: 'Tüm Türkiye' }).click();
  await expect(card).toHaveCount(0);
});

test('canlı veri WebSocket ile gelir (uv-live-server çalışırken)', async ({
  gotoPanelEditPage,
  readProvisionedDashboard,
  page,
}) => {
  test.skip(!process.env.CI && !process.env.UV_LIVE, 'Yerelde UV_LIVE=1 ile ve sunucu çalışırken çalıştırın');
  await openPanel({ gotoPanelEditPage, readProvisionedDashboard });
  const chip = page.getByTestId('uvmap-live');
  // Sunucu açılışta Open-Meteo'dan veri çeker; ilk mesaj birkaç saniye içinde gelir
  await expect(chip).toHaveAttribute('data-status', 'open', { timeout: 60_000 });
  await expect(chip).toContainText(/WebSocket · #\d+/, { timeout: 60_000 });
  await expect(page.getByTestId('uvmap-time')).toContainText('Canlı ·');
  // Kaydırıcıya dokununca tahmine geçer, "Canlı" düğmesi geri getirir
  await page.getByLabel('Saatleri oynat').click();
  await expect(page.getByTestId('uvmap-time')).not.toContainText('Canlı');
  await page.getByLabel('Durdur').click();
  // Grafana'nın ayar bölmesinde de "Canlı veri" düğmesi var; panelin içindekini seç
  await page.getByTestId('uvmap-panel').getByRole('button', { name: 'Canlı', exact: true }).click();
  await expect(page.getByTestId('uvmap-time')).toContainText('Canlı ·');
});
