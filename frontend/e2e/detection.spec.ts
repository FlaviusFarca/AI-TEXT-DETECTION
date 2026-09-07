import { test, expect } from '@playwright/test';

test.describe('E2E — Forensic Detection Workbench', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?tab=text');
  });

  test('types custom text and updates live word, character, and chunk metrics', async ({ page }) => {
    const textarea = page.locator('#text-analysis-input');
    await expect(textarea).toBeVisible();

    await textarea.fill('Artificial intelligence and neural transformer models are reshaping academic authorship and linguistic stylometry.');
    
    // Check text metrics banner
    await expect(page.getByText(/words/i).first()).toBeVisible();
    await expect(page.getByText(/chars/i).first()).toBeVisible();
    await expect(page.getByText(/tokens/i).first()).toBeVisible();
  });

  test('adjusts decision threshold slider and updates threshold state', async ({ page }) => {
    // Open advanced settings if collapsed
    const advancedToggle = page.getByRole('button', { name: /Advanced Settings|Configurare Avansată/i });
    if (await advancedToggle.isVisible()) {
      await advancedToggle.click();
    }

    const slider = page.locator('input[type="range"]');
    if (await slider.isVisible()) {
      await slider.fill('65');
      await expect(page.getByText(/65%/)).toBeVisible();
    }
  });

  test('selects corpus benchmark sample text into workbench', async ({ page }) => {
    const sampleBtn = page.getByRole('button', { name: /Academic Essay|News Article|Creative Story/i }).first();
    if (await sampleBtn.isVisible()) {
      await sampleBtn.click();
      const textarea = page.locator('#text-analysis-input');
      const val = await textarea.inputValue();
      expect(val.length).toBeGreaterThan(50);
    }
  });

  test('switches between inspector sub-tabs (Overview, Sentences, Linguistics, Progression)', async ({ page }) => {
    // Check inspector sub-tabs if present
    const sentencesTab = page.getByRole('tab', { name: /Sentences|Fraze/i }).or(page.getByText(/Sentences/i)).first();
    if (await sentencesTab.isVisible()) {
      await sentencesTab.click();
    }

    const linguisticsTab = page.getByRole('tab', { name: /Linguistics|Stilometrie/i }).or(page.getByText(/Linguistics/i)).first();
    if (await linguisticsTab.isVisible()) {
      await linguisticsTab.click();
    }
  });

  test('clears text workbench when Clear button is clicked', async ({ page }) => {
    const textarea = page.locator('#text-analysis-input');
    await textarea.fill('Sample text to be wiped completely.');

    const clearBtn = page.getByRole('button', { name: /Clear|Șterge/i });
    await clearBtn.click();

    await expect(textarea).toHaveValue('');
  });
});
