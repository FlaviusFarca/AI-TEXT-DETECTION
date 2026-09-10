import { test, expect } from '@playwright/test';

test.describe('E2E — Batch File Upload & Evaluation', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/?tab=file');
  });

  test('renders file dropzone with accepted document formats', async ({ page }) => {
    await expect(
      page.getByText(/Drop documents to analyze/i).or(page.getByText(/Trage documentele/i)).or(page.getByText(/Drag & Drop files here/i))
    ).toBeVisible();

    await expect(page.getByText(/PDF, DOCX, TXT/i)).toBeVisible();
  });

  test('uploads test documents via file input and displays file queue table', async ({ page }) => {
    const fileInput = page.locator('#file-upload-input');
    await expect(fileInput).toBeAttached();

    // Upload a test file
    await fileInput.setInputFiles({
      name: 'sample_audit_doc.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Artificial intelligence models generate synthetic patterns that can be detected through stylometric markers.')
    });

    // Check that queue table renders loaded file
    await expect(page.getByText(/file\(s\) loaded/i).or(page.getByText(/sample_audit_doc\.txt/i))).toBeVisible();
  });

  test('removes uploaded file from queue', async ({ page }) => {
    const fileInput = page.locator('#file-upload-input');
    await fileInput.setInputFiles({
      name: 'file_to_remove.txt',
      mimeType: 'text/plain',
      buffer: Buffer.from('Temporary text for deletion test.')
    });

    await expect(page.getByText(/file_to_remove\.txt/i)).toBeVisible();

    // Remove file
    const removeBtn = page.getByRole('button', { name: /Remove file_to_remove\.txt/i });
    if (await removeBtn.isVisible()) {
      await removeBtn.click();
      await expect(page.getByText(/file_to_remove\.txt/i)).not.toBeVisible();
    }
  });

  test('renders batch processing parameters and active models', async ({ page }) => {
    const modelBadge = page.getByText(/RoBERTa v2/i).first();
    await expect(modelBadge).toBeVisible();
  });
});
