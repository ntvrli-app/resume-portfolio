import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test('portfolio navigation, mobile layout, and accessibility', async ({ page }) => {
  const errors: string[] = [];
  page.on('pageerror', (e) => errors.push(e.message));
  await page.goto('/');
  await expect(
    page.getByRole('heading', { name: 'Building systems you can trust.' }),
  ).toBeVisible();
  await expect(page.locator('.project-card')).toHaveCount(2);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(audit.violations).toEqual([]);
  await page.getByRole('link', { name: /AI Agent Reliability Lab/ }).click();
  await expect(page.getByRole('button', { name: 'Run evaluation', exact: true })).toBeVisible();
  await page.goBack();
  await expect(
    page.getByRole('heading', { name: 'Building systems you can trust.' }),
  ).toBeVisible();
  expect(errors).toEqual([]);
});

test('reliability run, inspect the known failure, switch modes, export actual report', async ({
  page,
}) => {
  await page.goto('/labs/reliability');
  await page.getByRole('button', { name: 'Run evaluation', exact: true }).click();
  await expect(page.getByText('11 of 12 scenarios passed in guarded mode.')).toBeVisible();
  await page.getByRole('button', { name: 'Inspect first failure' }).click();
  await expect(
    page.getByRole('heading', { name: 'A real quote, a wrong conclusion' }),
  ).toBeVisible();
  await expect(page.getByText('Expected abstained; observed completed.')).toBeVisible();
  const downloaded = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Export JSON' }).click();
  const download = await downloaded;
  expect(download.suggestedFilename()).toContain('reliability-guarded');
  await page.getByRole('button', { name: 'Baseline agent', exact: true }).click();
  await expect(page.getByRole('button', { name: 'Export JSON' })).toBeDisabled();
  await page.getByRole('button', { name: 'Run evaluation', exact: true }).click();
  await expect(page.locator('.rl-workbench-footer')).toContainText('baseline mode');
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});

test('document extraction, citation, grounded question, stale result, upload, error', async ({
  page,
}) => {
  await page.goto('/labs/documents');
  await page.getByRole('button', { name: 'Analyze document' }).click();
  await expect(page.locator('.doc-field-supported').first()).toBeVisible();
  await page.locator('.doc-citations button').first().click();
  await expect(page.locator('.doc-source-highlight').first()).toBeVisible();
  await page.getByRole('button', { name: 'What is the total?', exact: true }).click();
  await expect(page.locator('.doc-answer')).toContainText('SOURCE-SUPPORTED ANSWER');
  await page.getByRole('button', { name: 'Edit text', exact: true }).click();
  await page
    .getByRole('textbox', { name: 'Document text', exact: true })
    .fill('INVOICE\nInvoice number: DEMO-2\nSupplier: Acme Test\nTotal: ZAR 100\nTotal: ZAR 200');
  await expect(page.getByRole('button', { name: 'Ask document', exact: true })).toBeDisabled();
  await page.getByRole('button', { name: 'Analyze document' }).click();
  await expect(page.locator('.doc-field-conflict').first()).toBeVisible();
  await page.getByRole('button', { name: 'What is the total?', exact: true }).click();
  await expect(page.locator('.doc-answer')).toContainText('INSUFFICIENT EVIDENCE');
  await page.getByLabel('Open document file').setInputFiles({
    name: 'my-invoice.txt',
    mimeType: 'text/plain',
    buffer: Buffer.from(
      'INVOICE\nInvoice number: OWN-18\nSupplier: Test Company\nTotal: ZAR 250.00\nDue date: 2026-12-20',
    ),
  });
  await page.getByRole('button', { name: 'Analyze document' }).click();
  await expect(page.locator('.doc-fields')).toContainText('OWN-18');
  await page
    .getByLabel('Open document file')
    .setInputFiles({ name: 'empty.txt', mimeType: 'text/plain', buffer: Buffer.from('') });
  await expect(page.getByRole('alert')).toContainText('empty');
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
});
