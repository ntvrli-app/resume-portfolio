import { test, expect } from '@playwright/test';

/** A tiny, valid one-page PDF fixture; byte offsets are calculated, not hard-coded. */
function makePdf(lines: string[]): Buffer {
  const escaped = lines.map((line) => line.replace(/([\\()])/g, '\\$1'));
  const stream = escaped.length
    ? `BT\n/F1 12 Tf\n50 760 Td\n${escaped.map((line, index) => `${index ? '0 -22 Td\n' : ''}(${line}) Tj`).join('\n')}\nET\n`
    : '0.8 g\n50 600 200 100 re f\n';
  const objects = [
    '<< /Type /Catalog /Pages 2 0 R >>',
    '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 612 792] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>',
    `<< /Length ${Buffer.byteLength(stream, 'ascii')} >>\nstream\n${stream}endstream`,
  ];
  let pdf = '%PDF-1.4\n';
  const offsets = [0];
  objects.forEach((object, index) => {
    offsets.push(Buffer.byteLength(pdf, 'ascii'));
    pdf += `${index + 1} 0 obj\n${object}\nendobj\n`;
  });
  const xrefOffset = Buffer.byteLength(pdf, 'ascii');
  pdf += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  pdf += offsets
    .slice(1)
    .map((offset) => `${offset.toString().padStart(10, '0')} 00000 n \n`)
    .join('');
  pdf += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${xrefOffset}\n%%EOF\n`;
  return Buffer.from(pdf, 'ascii');
}

test('text PDF upload extracts real fields and provides cited answers', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/labs/documents');
  await page.getByLabel('Open document file').setInputFiles({
    name: 'synthetic-invoice.pdf',
    mimeType: 'application/pdf',
    buffer: makePdf([
      'INVOICE - SYNTHETIC TEST DATA',
      'Invoice number: PDF-2026-102',
      'Supplier: Example PDF Studio',
      'Total: USD 250.00',
      'Due date: 2026-12-22',
    ]),
  });
  await expect(page.locator('.doc-filename')).toHaveText('synthetic-invoice.pdf');
  await page.getByRole('button', { name: 'Analyze document', exact: true }).click();
  await expect(page.locator('.doc-fields')).toContainText('PDF-2026-102');
  await expect(page.locator('.doc-fields')).toContainText('Example PDF Studio');
  await expect(page.locator('.doc-fields')).toContainText('2026-12-22');
  await page.getByRole('button', { name: 'What is the total?', exact: true }).click();
  await expect(page.locator('.doc-answer')).toContainText('SOURCE-SUPPORTED ANSWER');
  await expect(page.locator('.doc-answer')).toContainText('USD 250.00');
  await page.locator('.doc-answer .doc-citations button').click();
  await expect(page.locator('.doc-source-highlight')).toContainText('Total: USD 250.00');
  expect(errors).toEqual([]);
});

test('a PDF without selectable text explains the OCR limitation and preserves the source', async ({
  page,
}) => {
  await page.goto('/labs/documents');
  const source = page.getByRole('textbox', { name: 'Document text', exact: true });
  const originalText = await source.inputValue();
  await page.getByLabel('Open document file').setInputFiles({
    name: 'graphic-only.pdf',
    mimeType: 'application/pdf',
    buffer: makePdf([]),
  });
  await expect(page.getByRole('alert')).toContainText('No selectable text was found');
  await expect(page.getByRole('alert')).toContainText('OCR');
  await expect(source).toHaveValue(originalText);
  await expect(page.getByRole('button', { name: 'Analyze document', exact: true })).toBeEnabled();
});
