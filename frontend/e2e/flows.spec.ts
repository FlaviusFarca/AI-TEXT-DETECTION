import { test, expect } from '@playwright/test';

test.describe('TextScan Forensic Studio Enterprise E2E Tests', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('loads home page and displays tab navigation', async ({ page }) => {
    await expect(page).toHaveTitle(/TextScan/i);
    const tabs = page.locator('[role="tablist"][aria-label="Detection sections"] [role="tab"]');
    await expect(tabs).toHaveCount(4);
  });

  test('navigates seamlessly across workspace tabs with URL query sync', async ({ page }) => {
    // Click Upload file tab
    await page.getByRole('tab', { name: /Upload file/i }).click();
    await expect(page).toHaveURL(/tab=file/);
    await expect(page.getByText(/Drop documents to analyze/i).or(page.getByText(/Drag & Drop files here/i))).toBeVisible();

    // Click Model Guide tab
    await page.getByRole('tab', { name: /Model Guide/i }).click();
    await expect(page).toHaveURL(/tab=guide/);
    await expect(page.getByText(/RoBERTa/i).first()).toBeVisible();

    // Click Performance Metrics tab
    await page.getByRole('tab', { name: /Performance Metrics/i }).click();
    await expect(page).toHaveURL(/tab=metrics/);
    await expect(page.getByText(/F1-Score/i).or(page.getByText(/Accuracy/i))).toBeVisible();

    // Click back to Text workbench tab
    await page.getByRole('tab', { name: /Write \/ Paste text/i }).click();
    await expect(page).toHaveURL(/tab=text/);
  });

  test('switches language between English and Romanian bidirectionally', async ({ page }) => {
    const langBtn = page.getByRole('button', { name: /EN|RO/i });
    if (await langBtn.isVisible()) {
      await langBtn.click();
      // Verify Romanian strings
      await expect(page.getByText(/Scrie \/ Lipește text/i)).toBeVisible();

      // Toggle back to English
      await langBtn.click();
      await expect(page.getByText(/Write \/ Paste text/i)).toBeVisible();
    }
  });

  test('opens Pricing modal and displays calibrated plans', async ({ page }) => {
    const pricingBtn = page.getByRole('button', { name: /Pricing|Planuri/i }).first();
    if (await pricingBtn.isVisible()) {
      await pricingBtn.click();
      await expect(
        page.getByText(/Calibrated Detection Plans/i).or(page.getByText(/Planuri de Detecție Calibrate/i))
      ).toBeVisible();
      await expect(page.getByText(/Free Starter/i)).toBeVisible();
      await expect(page.getByText(/Pro Researcher/i)).toBeVisible();

      // Close modal
      const closeBtn = page.getByLabel(/Close pricing modal/i);
      await closeBtn.click();
      await expect(page.getByText(/Calibrated Detection Plans/i)).not.toBeVisible();
    }
  });

  test('opens and navigates API Keys & Webhooks modal', async ({ page }) => {
    const apiKeysBtn = page.getByRole('button', { name: /API|Webhooks/i }).first();
    if (await apiKeysBtn.isVisible()) {
      await apiKeysBtn.click();
      await expect(page.getByText(/Developer API & Webhooks/i)).toBeVisible();
      
      // Switch to Quickstart Code Examples tab
      const quickstartTab = page.getByText(/Quickstart Code Examples/i);
      if (await quickstartTab.isVisible()) {
        await quickstartTab.click();
        await expect(page.getByText(/cURL Request/i)).toBeVisible();
      }

      // Close modal
      const closeBtn = page.getByLabel(/Close API keys modal/i);
      await closeBtn.click();
      await expect(page.getByText(/Developer API & Webhooks/i)).not.toBeVisible();
    }
  });

  test('loads sample text and interacts with detection workbench', async ({ page }) => {
    // Click sample corpus chip if present
    const sampleBtn = page.getByRole('button', { name: /^Human$|^AI$|^Hybrid$/i }).first();
    if (await sampleBtn.isVisible()) {
      await sampleBtn.click();
      const textarea = page.locator('#text-analysis-input');
      const textVal = await textarea.inputValue();
      expect(textVal.length).toBeGreaterThan(20);
    }
  });

  test('maintains accessible keyboard navigation on tablist', async ({ page }) => {
    const firstTab = page.locator('[role="tablist"][aria-label="Detection sections"] [role="tab"]').first();
    await firstTab.focus();
    await expect(firstTab).toBeFocused();

    // Navigate using arrow keys
    await page.keyboard.press('ArrowRight');
    const secondTab = page.locator('[role="tablist"][aria-label="Detection sections"] [role="tab"]').nth(1);
    await expect(secondTab).toBeFocused();
  });
});
