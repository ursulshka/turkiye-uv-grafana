import { test, expect } from '@grafana/plugin-e2e';

// Uçtan uca (E2E) testler: Grafana çalışırken (docker compose up) `npm run e2e` ile çalışır.

test('iki geliştiricinin adı panelde görünür', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  const dashboard = await readProvisionedDashboard({ fileName: 'dashboard.json' });
  await gotoPanelEditPage({ dashboard, id: '1' });
  const developers = page.getByTestId('uvmap-developers');
  await expect(developers).toContainText('İlkim Dinç');
  await expect(developers).toContainText('Zeliha Ece Sancaklı');
});

test('örnek veriyle harita, saat ve lejant görünür', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  const dashboard = await readProvisionedDashboard({ fileName: 'dashboard.json' });
  await gotoPanelEditPage({ dashboard, id: '1' });
  await expect(page.getByTestId('uvmap-time')).toBeVisible();
  await expect(page.getByTestId('uvmap-legend')).toContainText('Çok Yüksek');
});

test('uyarı kartı görünür', async ({ gotoPanelEditPage, readProvisionedDashboard, page }) => {
  const dashboard = await readProvisionedDashboard({ fileName: 'dashboard.json' });
  await gotoPanelEditPage({ dashboard, id: '1' });
  await expect(page.getByTestId('uvmap-alert')).toBeVisible();
});
