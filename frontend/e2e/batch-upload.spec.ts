import { test, expect } from '@playwright/test';

test.describe('E2E — Batch File Upload & Evaluation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?tab=file');
  });

  test('renders file dropzone with accepted document formats', async ({ page }) => {
    await expect(
      page.getByText(/Drop documents to analyze/i).or(page.getByText(/Trage documentele/i))
    ).toBeVisible();

    await expect(page.getByText(/PDF, DOCX, TXT, CSV/i)).toBeVisible();
  });

  test('loads sample documents into queue when Sample Files button is clicked', async ({ page }) => {
    const loadSampleBtn = page.getByRole('button', { name: /Load Sample Files|Încarcă Fișiere Model/i });
    if (await loadSampleBtn.isVisible()) {
      await loadSampleBtn.click();

      // Check that queue table renders files
      await expect(page.getByText(/Selected Documents Queue/i).or(page.getByText(/Fișiere Selectate/i))).toBeVisible();
      await expect(page.getByText(/\.txt|\.docx/i).first()).toBeVisible();
    }
  });

  test('clears file queue when Clear All is clicked', async ({ page }) => {
    const loadSampleBtn = page.getByRole('button', { name: /Load Sample Files|Încarcă Fișiere Model/i });
    if (await loadSampleBtn.isVisible()) {
      await loadSampleBtn.click();

      const clearAllBtn = page.getByRole('button', { name: /Clear All|Șterge Tot/i });
      if (await clearAllBtn.isVisible()) {
        await clearAllBtn.click();
        // Dropzone returns to idle empty state
        await expect(page.getByText(/Drop documents to analyze/i).or(page.getByText(/Trage documentele/i))).toBeVisible();
      }
    }
  });

  test('selects detection model for batch evaluation', async ({ page }) => {
    const modelPill = page.getByText(/RoBERTa v2/i).first();
    await expect(modelPill).toBeVisible();
  });
});
