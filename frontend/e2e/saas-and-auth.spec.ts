import { test, expect } from '@playwright/test';

test.describe('E2E — SaaS, Subscriptions & Ephemeral API Keys', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('opens Pricing Modal and toggles between annual and monthly billing', async ({ page }) => {
    const pricingBtn = page.getByRole('button', { name: /Pricing|Planuri/i }).first();
    await pricingBtn.click();

    await expect(page.getByText(/Calibrated Detection Plans/i).or(page.getByText(/Planuri de Detecție Calibrate/i))).toBeVisible();
    await expect(page.getByText(/Free Starter/i)).toBeVisible();
    await expect(page.getByText(/Pro Researcher/i)).toBeVisible();
    await expect(page.getByText(/Institutional/i)).toBeVisible();

    // Toggle billing cadence
    const monthlyBtn = page.getByText(/Monthly|Lunar/i).first();
    if (await monthlyBtn.isVisible()) {
      await monthlyBtn.click();
      await expect(page.getByText(/\$29/)).toBeVisible();
    }

    const annualBtn = page.getByText(/Annual|Anual/i).first();
    if (await annualBtn.isVisible()) {
      await annualBtn.click();
      await expect(page.getByText(/\$24/)).toBeVisible();
    }

    // Close modal
    await page.keyboard.press('Escape');
  });

  test('interacts with Developer API Keys modal and in-memory ephemeral key', async ({ page }) => {
    const apiBtn = page.getByRole('button', { name: /API|Webhooks/i }).first();
    if (await apiBtn.isVisible()) {
      await apiBtn.click();

      await expect(page.getByText(/Developer API & Webhooks/i)).toBeVisible();

      // Test Ephemeral Key Section
      const ephemeralInput = page.getByPlaceholder(/Paste custom API key/i);
      await expect(ephemeralInput).toBeVisible();

      await ephemeralInput.fill('sk_live_test_e2e_ephemeral_token_456');
      const applyBtn = page.getByRole('button', { name: /Apply Key/i });
      await applyBtn.click();

      // Verify Active in Memory badge appears
      await expect(page.getByText(/Active in Memory/i)).toBeVisible();

      // Clear key
      const clearKeyBtn = page.getByRole('button', { name: /Clear Key/i });
      await clearKeyBtn.click();
      await expect(page.getByText(/No session key attached/i)).toBeVisible();

      // Close modal
      await page.keyboard.press('Escape');
    }
  });

  test('switches to Quickstart Code Examples tab in Developer modal', async ({ page }) => {
    const apiBtn = page.getByRole('button', { name: /API|Webhooks/i }).first();
    if (await apiBtn.isVisible()) {
      await apiBtn.click();

      const docsTab = page.getByText(/Quickstart Code Examples/i);
      if (await docsTab.isVisible()) {
        await docsTab.click();
        await expect(page.getByText(/cURL Request/i)).toBeVisible();
        await expect(page.getByText(/Python \(requests\)/i)).toBeVisible();
      }

      await page.keyboard.press('Escape');
    }
  });
});
