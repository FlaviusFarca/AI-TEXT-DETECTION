import { test, expect } from '@playwright/test';

test.describe('TextScan Forensic Studio E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('loads home page and displays tab navigation', async ({ page }) => {
    await expect(page).toHaveTitle(/TextScan/i);
    const tabs = page.locator('[role="tab"]');
    await expect(tabs).toHaveCount(4);
  });

  test('navigates seamlessly across workspace tabs', async ({ page }) => {
    // Click Upload file tab
    await page.getByRole('tab', { name: /Upload file/i }).click();
    await expect(page).toHaveURL(/tab=file/);
    await expect(page.getByText(/Drag and drop files/i).or(page.getByText(/Drop documents/i))).toBeVisible();

    // Click Model Guide tab
    await page.getByRole('tab', { name: /Model Guide/i }).click();
    await expect(page).toHaveURL(/tab=guide/);

    // Click Metrics tab
    await page.getByRole('tab', { name: /Performance Metrics/i }).click();
    await expect(page).toHaveURL(/tab=metrics/);

    // Click back to Text tab
    await page.getByRole('tab', { name: /Write \/ Paste text/i }).click();
    await expect(page).toHaveURL(/tab=text/);
  });

  test('switches language between English and Romanian', async ({ page }) => {
    const langBtn = page.getByRole('button', { name: /EN|RO/i });
    if (await langBtn.isVisible()) {
      await langBtn.click();
      // Should show Romanian translations
      await expect(page.getByText(/Scrie \/ Lipește text/i)).toBeVisible();
    }
  });

  test('opens Pricing modal and displays calibrated plans', async ({ page }) => {
    const pricingBtn = page.getByRole('button', { name: /Pricing|Planuri/i }).first();
    if (await pricingBtn.isVisible()) {
      await pricingBtn.click();
      await expect(page.getByText(/Calibrated Detection Plans/i).or(page.getByText(/Planuri de Detecție Calibrate/i))).toBeVisible();
    }
  });
});
