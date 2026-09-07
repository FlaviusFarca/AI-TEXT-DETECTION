import { test, expect } from '@playwright/test';

test.describe('E2E — Accessibility & Internationalization', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/');
  });

  test('verifies WAI-ARIA tablist, tab, and tabpanel associations', async ({ page }) => {
    const tablist = page.locator('[role="tablist"]');
    await expect(tablist).toBeVisible();

    const textTab = page.locator('#tab-text');
    await expect(textTab).toHaveAttribute('role', 'tab');
    await expect(textTab).toHaveAttribute('aria-selected', 'true');
    await expect(textTab).toHaveAttribute('aria-controls', 'panel-text');

    const panelText = page.locator('#panel-text');
    await expect(panelText).toHaveAttribute('role', 'tabpanel');
    await expect(panelText).toHaveAttribute('aria-labelledby', 'tab-text');
  });

  test('navigates tablist using keyboard arrow keys', async ({ page }) => {
    const firstTab = page.locator('#tab-text');
    await firstTab.focus();
    await expect(firstTab).toBeFocused();

    // Press ArrowRight to focus Upload tab
    await page.keyboard.press('ArrowRight');
    const secondTab = page.locator('#tab-file');
    await expect(secondTab).toBeFocused();

    // Press Enter to activate tab
    await page.keyboard.press('Enter');
    await expect(page).toHaveURL(/tab=file/);
    await expect(page.locator('#panel-file')).toBeVisible();
  });

  test('switches language between English and Romanian and updates UI strings', async ({ page }) => {
    const langToggle = page.getByRole('button', { name: /EN|RO/i });
    if (await langToggle.isVisible()) {
      // Toggle to Romanian
      await langToggle.click();
      await expect(page.getByText(/Scrie \/ Lipește text/i)).toBeVisible();
      await expect(page.getByText(/Încarcă fișier/i)).toBeVisible();

      // Toggle back to English
      await langToggle.click();
      await expect(page.getByText(/Write \/ Paste text/i)).toBeVisible();
      await expect(page.getByText(/Upload file/i)).toBeVisible();
    }
  });

  test('verifies accessible form label for text editor textarea', async ({ page }) => {
    const textarea = page.locator('#text-analysis-input');
    await expect(textarea).toBeVisible();
    await expect(textarea).toHaveAttribute('aria-label', /Text for AI detection analysis/i);
  });
});
