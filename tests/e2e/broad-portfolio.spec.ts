import { test, expect, type Page, type Response } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';
import type {
  ReviewCommand,
  ReviewState,
  ReviewSuccess,
  SessionCreated,
} from '../../worker/review-types';

async function expectAccessibleAndContained(page: Page) {
  const audit = await new AxeBuilder({ page })
    .withTags(['wcag2a', 'wcag2aa', 'wcag21aa'])
    .analyze();
  expect(audit.violations).toEqual([]);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
}

function isCommandResponse(response: Response, action: ReviewCommand['action']) {
  return (
    response.url().endsWith('/commands') &&
    response.request().method() === 'POST' &&
    response.request().postDataJSON()?.action === action
  );
}

async function commandResult(
  page: Page,
  action: ReviewCommand['action'],
  trigger: () => Promise<unknown>,
) {
  const response = page.waitForResponse((reply) => isCommandResponse(reply, action));
  await trigger();
  const reply = await response;
  expect(reply.status()).toBe(200);
  return (await reply.json()) as ReviewSuccess;
}

async function startDemo(page: Page) {
  await page.goto('/labs/review');
  const createdResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith('/api/review/sessions') && response.request().method() === 'POST',
  );
  const initialRead = page.waitForResponse(
    (response) =>
      /\/api\/review\/sessions\/[^/]+$/.test(response.url()) &&
      response.request().method() === 'GET',
  );
  await page.getByRole('button', { name: 'Start a review demo', exact: true }).click();
  const response = await createdResponse;
  expect(response.status()).toBe(201);
  const created = (await response.json()) as SessionCreated;
  expect((await initialRead).status()).toBe(200);
  await expect(page.getByRole('button', { name: 'Submit version 1', exact: true })).toBeEnabled();
  return created;
}

async function switchRole(page: Page, role: 'Producer' | 'Reviewer') {
  const button = page
    .getByRole('group', { name: 'Demo role' })
    .getByRole('button', { name: role, exact: true });
  await button.click();
  await expect(button).toHaveAttribute('aria-pressed', 'true');
}

test('Conduct leads the portfolio and opens an honest, keyboard-operable case study', async ({
  page,
}) => {
  const errors: string[] = [];
  page.on('pageerror', (error) => errors.push(error.message));
  await page.goto('/');
  await expect(page).toHaveTitle('Taahir Bhamjee — Software & Product Engineer');
  const firstProject = page.locator('#work > article').first();
  await expect(firstProject.getByRole('heading', { name: 'Conduct', exact: true })).toBeVisible();
  await expect(firstProject).toContainText('Full-stack ownership');
  await expect(page.getByRole('link', { name: 'Try the workflow', exact: true })).toHaveAttribute(
    'href',
    '/labs/review',
  );
  await expectAccessibleAndContained(page);
  await firstProject.getByRole('link', { name: 'Explore the case study', exact: true }).click();
  await expect(page).toHaveURL(/\/conduct$/);
  await expect(page.getByRole('heading', { name: 'Conduct.', exact: true })).toBeVisible();
  await expect(page.locator('.conduct-facts')).toContainText('Sole software creator & developer');

  const steps = page.getByRole('group', { name: 'Walkthrough steps' });
  const detail = page.locator('#conduct-step-detail');
  const walkthrough = [
    { button: '01 Submit v1', title: 'A submission becomes a fixed record.', version: 'Version 1' },
    {
      button: '02 Request changes',
      title: 'Review creates a decision, not just a comment.',
      version: 'Version 1',
    },
    { button: '03 Submit v2', title: 'The correction gets its own version.', version: 'Version 2' },
    {
      button: '04 Accept v2',
      title: 'Acceptance belongs to a specific version.',
      version: 'Version 2',
    },
    {
      button: '05 Check closure',
      title: 'Accepted does not automatically mean closed.',
      version: 'Version 2',
    },
  ];
  for (const step of walkthrough) {
    const button = steps.getByRole('button', { name: step.button, exact: true });
    await button.focus();
    await page.keyboard.press('Enter');
    await expect(button).toHaveAttribute('aria-pressed', 'true');
    await expect(steps.locator('button[aria-pressed="true"]')).toHaveCount(1);
    await expect(detail.getByRole('heading', { name: step.title, exact: true })).toBeVisible();
    await expect(detail).toContainText(step.version);
  }
  await expect(detail).toContainText('Custodian pending');
  await expect(page.locator('.conduct-walkthrough-footer')).toContainText(
    'not a live connection to Conduct',
  );
  await expect(
    page.getByRole('link', { name: 'Try the independent public review lab' }),
  ).toHaveAttribute('href', '/labs/review');
  const decision = page.locator('.conduct-decision').first();
  await decision.locator('summary').focus();
  await page.keyboard.press('Space');
  await expect(decision.locator('details > p')).toBeVisible();
  await expect(decision.locator('details')).toContainText('checking authority on the server');
  await expectAccessibleAndContained(page);
  expect(errors).toEqual([]);
});

test('engineering filters reveal relevant evidence with inspectable public source links', async ({
  page,
}) => {
  await page.goto('/engineering/');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText(
    /Skills, with something\s*to inspect\./,
  );
  const filters = page.getByRole('group', { name: 'Filter engineering evidence' });
  const cards = page.locator('.eng-evidence-card');
  await expect(cards).toHaveCount(8);
  const cases = [
    {
      category: 'Product / UI',
      titles: ['Interfaces with deliberate state.', 'Evidence you can actually review.'],
    },
    {
      category: 'Systems / Data',
      titles: ['Structured facts, preserved sources.', 'Workflow rules owned by the server.'],
    },
    {
      category: 'AI / Evaluation',
      titles: ['Evaluate behavior, retain the failure.', 'A bounded provider integration.'],
    },
    {
      category: 'Quality / Delivery',
      titles: ['Checks that exercise the experience.', 'Clear runtime boundaries.'],
    },
  ];
  for (const item of cases) {
    const filter = filters.getByRole('button', { name: item.category, exact: true });
    await filter.focus();
    await page.keyboard.press('Enter');
    await expect(filter).toHaveAttribute('aria-pressed', 'true');
    await expect(filters.locator('button[aria-pressed="true"]')).toHaveCount(1);
    await expect(cards).toHaveCount(2);
    await expect(page.locator('.eng-result-count')).toContainText(
      `2 evidence paths / ${item.category}`,
    );
    for (const title of item.titles) {
      const card = page.getByRole('article', { name: title, exact: true });
      await expect(card).toBeVisible();
      await expect(card.locator('.eng-references a')).toHaveCount(3);
      for (const link of await card.locator('.eng-references a').all()) {
        const path = await link.locator('code').innerText();
        await expect(link).toHaveAttribute(
          'href',
          `https://github.com/ntvrli-app/resume-portfolio/blob/feat/engineering-portfolio/${path}`,
        );
        await expect(link).toHaveAttribute('target', '_blank');
        await expect(link).toHaveAttribute('rel', 'noreferrer');
      }
    }
  }
  await filters.getByRole('button', { name: 'Systems / Data', exact: true }).click();
  const serverEvidence = page.getByRole('article', {
    name: 'Workflow rules owned by the server.',
    exact: true,
  });
  await expect(
    serverEvidence.getByRole('link', { name: 'Try the review workflow', exact: true }),
  ).toHaveAttribute('href', '/labs/review');
  await serverEvidence.locator('summary').focus();
  await page.keyboard.press('Space');
  await expect(serverEvidence.locator('details > p')).toBeVisible();
  await expect(serverEvidence.locator('details')).toContainText('not identity authentication');
  await expectAccessibleAndContained(page);
  await filters.getByRole('button', { name: /All evidence/ }).click();
  await expect(cards).toHaveCount(8);
  await expectAccessibleAndContained(page);
});

test('a real review preserves version one through changes, acceptance and session restoration', async ({
  page,
}) => {
  const created = await startDemo(page);
  await expect(page.getByRole('checkbox', { name: /Keyboard navigation/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Colour contrast/ })).not.toBeChecked();
  const first = await commandResult(page, 'submit', () =>
    page.getByRole('button', { name: 'Submit version 1', exact: true }).click(),
  );
  const originalSnapshot = first.state.submissions[0];
  expect(originalSnapshot.evidenceIds).toEqual(['keyboard']);
  await expect(page.locator('.rv-status')).toHaveText('Awaiting review');
  await expect(page.getByRole('checkbox', { name: /Keyboard navigation/ })).toBeDisabled();
  await switchRole(page, 'Reviewer');

  const rejectedAcceptance = page.waitForResponse((response) =>
    isCommandResponse(response, 'accept'),
  );
  await page.getByRole('button', { name: 'Accept version 1', exact: true }).click();
  expect((await rejectedAcceptance).status()).toBe(422);
  await expect(page.getByRole('alert')).toContainText('Acceptance requires all three');
  await expect(page.locator('.rv-status')).toHaveText('Awaiting review');
  await expect(page.locator('.rv-history li')).toHaveCount(2);
  await commandResult(page, 'request_changes', () =>
    page.getByRole('button', { name: 'Request changes', exact: true }).click(),
  );
  await expect(page.locator('.rv-status')).toHaveText('Changes requested');
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expectAccessibleAndContained(page);

  await switchRole(page, 'Producer');
  await page.getByRole('checkbox', { name: /Colour contrast/ }).check();
  await page.getByRole('checkbox', { name: /Screen reader labels/ }).check();
  await expect(page.getByRole('button', { name: 'Submit version 2', exact: true })).toBeDisabled();
  await commandResult(page, 'edit', () =>
    page.getByRole('button', { name: 'Save evidence', exact: true }).click(),
  );
  const second = await commandResult(page, 'submit', () =>
    page.getByRole('button', { name: 'Submit version 2', exact: true }).click(),
  );
  expect(second.state.submissions[0]).toEqual(originalSnapshot);
  await switchRole(page, 'Reviewer');
  const accepted = await commandResult(page, 'accept', () =>
    page.getByRole('button', { name: 'Accept version 2', exact: true }).click(),
  );
  expect(accepted.state.status).toBe('accepted');
  expect(accepted.state.submissions[0]).toEqual(originalSnapshot);
  expect(accepted.state.submissions[1].evidenceIds).toEqual([
    'keyboard',
    'contrast',
    'screen-reader',
  ]);
  expect(accepted.state.history.map((event) => event.action)).toEqual([
    'created',
    'submit',
    'request_changes',
    'edit',
    'submit',
    'accept',
  ]);
  expect(
    accepted.state.history.filter((event) => event.action === 'request_changes')[0]
      .submissionVersion,
  ).toBe(1);
  expect(accepted.state.history.at(-1)?.submissionVersion).toBe(2);
  await expect(page.locator('.rv-status')).toHaveText('Accepted');
  await expect(page.locator('.rv-history li')).toHaveCount(6);
  const versions = page.getByRole('group', { name: 'Inspect submitted version' });
  await versions.getByRole('button', { name: 'Version 1', exact: true }).click();
  await expect(page.locator('.rv-snapshot')).toContainText('Frozen version 1');
  await expect(page.locator('.rv-snapshot li.is-present')).toHaveCount(1);
  await expect(page.locator('.rv-snapshot li').filter({ hasText: 'Missing' })).toHaveCount(2);
  await versions.getByRole('button', { name: 'Version 2', exact: true }).click();
  await expect(page.locator('.rv-snapshot li.is-present')).toHaveCount(3);
  await expectAccessibleAndContained(page);

  const restoredResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/review/sessions/${created.sessionId}`) &&
      response.request().method() === 'GET',
  );
  await page.reload();
  const restored = (await (await restoredResponse).json()) as ReviewSuccess;
  expect(restored.state).toEqual(accepted.state);
  await expect(page.locator('.rv-status')).toHaveText('Accepted');
  await expect(page.locator('.rv-history li')).toHaveCount(6);
  await page
    .getByRole('group', { name: 'Inspect submitted version' })
    .getByRole('button', { name: 'Version 1', exact: true })
    .click();
  await expect(page.locator('.rv-snapshot li.is-present')).toHaveCount(1);
});

test('a lost server response keeps the selection and retries the exact committed command once', async ({
  page,
}) => {
  await startDemo(page);
  await page.getByRole('checkbox', { name: /Colour contrast/ }).check();
  let originalCommand: ReviewCommand | undefined;
  let committedState: ReviewState | undefined;
  await page.route(
    '**/api/review/sessions/*/commands',
    async (route) => {
      originalCommand = route.request().postDataJSON() as ReviewCommand;
      // Commit against the real Worker, then drop only its response to simulate an uncertain save.
      const committed = await route.fetch();
      expect(committed.status()).toBe(200);
      committedState = ((await committed.json()) as ReviewSuccess).state;
      await route.abort('failed');
    },
    { times: 1 },
  );
  await page.getByRole('button', { name: 'Save evidence', exact: true }).click();
  await expect(page.getByRole('alert')).toContainText('The result could not be confirmed');
  await expect(page.getByRole('checkbox', { name: /Colour contrast/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Screen reader labels/ })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Save evidence', exact: true })).toBeDisabled();
  await expectAccessibleAndContained(page);

  const retryResponse = page.waitForResponse((response) => isCommandResponse(response, 'edit'));
  await page.getByRole('button', { name: 'Retry exact request', exact: true }).click();
  const retry = await retryResponse;
  expect(retry.request().postDataJSON()).toEqual(originalCommand);
  const replay = (await retry.json()) as ReviewSuccess;
  expect(replay.replayed).toBe(true);
  expect(replay.state).toEqual(committedState);
  expect(replay.state.history.map((event) => event.action)).toEqual(['created', 'edit']);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.locator('.rv-feedback')).toContainText('No duplicate decision was added');
  await expect(page.locator('.rv-history li')).toHaveCount(2);
  await expect(page.getByRole('checkbox', { name: /Colour contrast/ })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Submit version 1', exact: true })).toBeEnabled();
});

test('a stale browser view cannot overwrite newer server evidence and can refresh safely', async ({
  page,
}) => {
  const created = await startDemo(page);
  await page.getByRole('checkbox', { name: /Colour contrast/ }).check();
  // A second client saves a different selection without updating this browser's rendered revision.
  const newer = await page.request.post(`/api/review/sessions/${created.sessionId}/commands`, {
    headers: {
      Origin: new URL(page.url()).origin,
      Authorization: `Bearer ${created.capabilities.author}`,
    },
    data: {
      commandId: crypto.randomUUID(),
      expectedRevision: 0,
      action: 'edit',
      evidenceIds: ['keyboard', 'screen-reader'],
    },
  });
  expect(newer.status()).toBe(200);
  const newerState = ((await newer.json()) as ReviewSuccess).state;
  const conflictResponse = page.waitForResponse((response) => isCommandResponse(response, 'edit'));
  await page.getByRole('button', { name: 'Save evidence', exact: true }).click();
  const conflict = await conflictResponse;
  expect(conflict.status()).toBe(409);
  expect((await conflict.json()).error.code).toBe('STALE_REVISION');
  await expect(page.getByRole('alert')).toContainText('This view is out of date.');
  await expect(page.getByRole('checkbox', { name: /Colour contrast/ })).toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Screen reader labels/ })).not.toBeChecked();
  await expect(page.getByRole('button', { name: 'Save evidence', exact: true })).toBeDisabled();
  const latestResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/review/sessions/${created.sessionId}`) &&
      response.request().method() === 'GET',
  );
  await page
    .getByRole('alert')
    .getByRole('button', { name: 'Refresh saved state', exact: true })
    .click();
  expect(((await (await latestResponse).json()) as ReviewSuccess).state).toEqual(newerState);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /Colour contrast/ })).not.toBeChecked();
  await expect(page.getByRole('checkbox', { name: /Screen reader labels/ })).toBeChecked();
  await expect(page.getByRole('button', { name: 'Submit version 1', exact: true })).toBeEnabled();
  await expectAccessibleAndContained(page);
});

test('a server error after committing supports exact retry and refresh recovery', async ({
  page,
}) => {
  const created = await startDemo(page);
  let originalCommand: ReviewCommand | undefined;
  let committedState: ReviewState | undefined;
  async function failNextReply() {
    await page.route(
      '**/api/review/sessions/*/commands',
      async (route) => {
        originalCommand = route.request().postDataJSON() as ReviewCommand;
        const committed = await route.fetch();
        expect(committed.status()).toBe(200);
        committedState = ((await committed.json()) as ReviewSuccess).state;
        await route.fulfill({
          status: 503,
          contentType: 'application/json',
          body: JSON.stringify({
            error: {
              code: 'INTERNAL_ERROR',
              message: 'The response was interrupted after saving.',
            },
          }),
        });
      },
      { times: 1 },
    );
  }
  await page.getByRole('checkbox', { name: /Colour contrast/ }).check();
  await failNextReply();
  await page.getByRole('button', { name: 'Save evidence', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Retry exact request', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('checkbox', { name: /Colour contrast/ })).toBeChecked();
  const retryResponse = page.waitForResponse((response) => isCommandResponse(response, 'edit'));
  await page.getByRole('button', { name: 'Retry exact request', exact: true }).click();
  const retry = await retryResponse;
  expect(retry.request().postDataJSON()).toEqual(originalCommand);
  const replay = (await retry.json()) as ReviewSuccess;
  expect(replay.replayed).toBe(true);
  expect(replay.state).toEqual(committedState);
  await expect(page.locator('.rv-feedback')).toContainText('No duplicate decision was added');
  await expect(page.locator('.rv-history li')).toHaveCount(2);

  // A later uncertain save can instead be resolved by inspecting the real latest state.
  await page.getByRole('checkbox', { name: /Screen reader labels/ }).check();
  await failNextReply();
  await page.getByRole('button', { name: 'Save evidence', exact: true }).click();
  await expect(
    page.getByRole('button', { name: 'Retry exact request', exact: true }),
  ).toBeVisible();
  await expect(page.getByRole('button', { name: 'Submit version 1', exact: true })).toBeDisabled();
  const refreshedResponse = page.waitForResponse(
    (response) =>
      response.url().endsWith(`/api/review/sessions/${created.sessionId}`) &&
      response.request().method() === 'GET',
  );
  await page
    .getByRole('alert')
    .getByRole('button', { name: 'Refresh saved state', exact: true })
    .click();
  expect(((await (await refreshedResponse).json()) as ReviewSuccess).state).toEqual(committedState);
  await expect(page.getByRole('alert')).toHaveCount(0);
  await expect(page.getByRole('checkbox', { name: /Screen reader labels/ })).toBeChecked();
  await expect(page.locator('.rv-history li')).toHaveCount(3);
  await expect(page.getByRole('button', { name: 'Submit version 1', exact: true })).toBeEnabled();
  await expectAccessibleAndContained(page);
});
