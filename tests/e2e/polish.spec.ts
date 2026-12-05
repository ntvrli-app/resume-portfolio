import { test, expect } from '@playwright/test';

test('direct section links and trailing-slash lab links reach the requested content', async ({
  page,
}) => {
  await page.goto('/#about');
  const about = page.locator('#about');
  await expect(about).toBeInViewport();

  await page.goto('/labs/reliability/');
  await expect(page.getByRole('button', { name: 'Run evaluation', exact: true })).toBeVisible();
  await page.goto('/labs/documents/');
  await expect(page.getByRole('button', { name: 'Analyze document', exact: true })).toBeVisible();
});

test('homepage principles and project decisions are keyboard-operable', async ({ page }) => {
  await page.goto('/');
  const visual = page.getByRole('region', { name: 'Explore the engineering approach' });
  const ground = visual.getByRole('button', { name: /Ground/ });
  await ground.focus();
  await page.keyboard.press('Enter');
  await expect(ground).toHaveAttribute('aria-pressed', 'true');
  await expect(visual).toContainText('Follow the evidence.');
  const verify = visual.getByRole('button', { name: /Verify/ });
  await verify.focus();
  await page.keyboard.press('Space');
  await expect(verify).toHaveAttribute('aria-pressed', 'true');
  await expect(ground).toHaveAttribute('aria-pressed', 'false');
  await expect(visual).toContainText('Make failure visible.');

  const decisions = page.locator('.project-decisions');
  await expect(decisions).toHaveCount(2);
  for (const decision of await decisions.all()) {
    await decision.locator('summary').focus();
    await page.keyboard.press('Enter');
    await expect(decision.locator('dl')).toBeVisible();
    await expect(decision).toContainText('The tradeoff');
    await expect(decision.getByRole('link')).toHaveAttribute(
      'href',
      /github\.com\/ntvrli-app\/resume-portfolio\/tree\/feat\/engineering-portfolio\/docs\//,
    );
    await decision.locator('summary').focus();
    await page.keyboard.press('Space');
    await expect(decision.locator('dl')).toBeHidden();
  }
});

test('mobile navigation supports Escape and moves focus to the requested section', async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/labs/reliability');
  const toggle = page.getByRole('button', { name: 'Open navigation', exact: true });
  await toggle.click();
  const navigation = page.getByRole('navigation', { name: 'Main navigation' });
  await expect(navigation).toBeVisible();
  await page.keyboard.press('Escape');
  await expect(navigation).toBeHidden();
  await expect(toggle).toBeFocused();

  await toggle.click();
  await navigation.getByRole('link', { name: 'About me', exact: true }).click();
  await expect(page).toHaveURL(/\/#about$/);
  await expect(navigation).toBeHidden();
  await expect(page.locator('#about')).toBeFocused();
  await expect(page.locator('#about')).toBeInViewport();
});

test('comparison preserves both measured fixture reports and exposes the semantic gap', async ({
  page,
}) => {
  await page.goto('/labs/reliability');
  await page.getByRole('button', { name: 'Run evaluation', exact: true }).click();
  await page.getByRole('button', { name: 'Compare both configurations', exact: true }).click();
  const baseline = page.getByRole('button', { name: 'Inspect baseline results: 2 of 12 passed' });
  const guarded = page.getByRole('button', { name: 'Inspect guarded results: 11 of 12 passed' });
  await expect(baseline).toBeVisible();
  await expect(guarded).toBeVisible();
  await baseline.click();
  await expect(page.getByRole('button', { name: 'Export JSON', exact: true })).toBeEnabled();
  await expect(page.locator('.rl-workbench-footer')).toContainText(
    '2 of 12 scenarios passed in baseline mode.',
  );
  await guarded.click();
  await expect(page.getByRole('button', { name: 'Export JSON', exact: true })).toBeEnabled();
  await page.getByRole('button', { name: 'Inspect first failure', exact: true }).click();
  const scenario = page.getByRole('heading', {
    name: 'A real quote, a wrong conclusion',
    exact: true,
  });
  await expect(scenario).toBeFocused();
  await expect(scenario).toBeInViewport();
  const outcomes = page.locator('[aria-label="Outcomes for this scenario"]');
  await expect(outcomes).toContainText('baseline');
  await expect(outcomes).toContainText('guarded');
  await expect(outcomes.locator('> div').filter({ hasText: 'failed' })).toHaveCount(2);
  const detailBounds = await page.locator('.rl-detail').boundingBox();
  const workbenchBounds = await page
    .getByRole('region', { name: 'Evaluation workbench' })
    .boundingBox();
  expect(detailBounds).not.toBeNull();
  expect(workbenchBounds).not.toBeNull();
  expect(detailBounds!.x + detailBounds!.width).toBeLessThanOrEqual(
    workbenchBounds!.x + workbenchBounds!.width,
  );
  await expect(page.getByText('Expected abstained; observed completed.')).toBeVisible();
});

test('document review filters fields, follows evidence, and abstains on unsupported questions', async ({
  page,
}) => {
  await page.goto('/labs/documents');
  await page.getByLabel('Start with a synthetic sample').selectOption('conflict');
  await page.getByRole('button', { name: 'Analyze document', exact: true }).click();
  const results = page.getByRole('heading', { name: 'Extracted evidence', exact: true });
  await expect(results).toBeFocused();
  const conflicts = page.locator('.doc-stats').getByRole('button', { name: /Conflicts/ });
  await conflicts.click();
  await expect(conflicts).toHaveAttribute('aria-pressed', 'true');
  await expect(page.locator('.doc-fields .doc-field')).toHaveCount(1);
  await expect(page.locator('.doc-fields .doc-field-conflict')).toHaveCount(1);
  await page.locator('.doc-fields .doc-citations button').first().click();
  await expect(
    page.getByRole('region', { name: 'Document source with line numbers' }),
  ).toBeFocused();
  await expect(page.locator('.doc-source-highlight')).toContainText('Total: USD 1,200.00');
  await expect(page.locator('.doc-citation-context')).toContainText('Total: USD 1,200.00');
  await page.getByRole('button', { name: 'Back to fields', exact: true }).click();
  await expect(results).toBeFocused();
  await expect(results).toBeInViewport();
  // Reopening the same citation must move focus again, even though the source view is unchanged.
  await page.locator('.doc-fields .doc-citations button').first().click();
  await expect(
    page.getByRole('region', { name: 'Document source with line numbers' }),
  ).toBeFocused();
  await page.getByRole('button', { name: 'Back to fields', exact: true }).click();
  await expect(results).toBeFocused();
  await page.getByRole('button', { name: 'Show all fields', exact: true }).click();
  await expect(page.locator('.doc-fields .doc-field-supported').first()).toBeVisible();
  await page.getByRole('button', { name: 'Try an unsupported question', exact: true }).click();
  await expect(page.locator('.doc-answer')).toContainText('INSUFFICIENT EVIDENCE');

  await page.getByLabel('Start with a synthetic sample').selectOption('lease');
  await expect(page.locator('.doc-answer')).toHaveCount(0);
  await expect(page.locator('.doc-citation-context')).toHaveCount(0);
  await page.getByRole('button', { name: 'Analyze document', exact: true }).click();
  await expect(page.locator('.doc-fields .doc-field-supported').first()).toBeVisible();
  await expect(page.locator('.doc-fields .doc-field-missing').first()).toBeVisible();
});
