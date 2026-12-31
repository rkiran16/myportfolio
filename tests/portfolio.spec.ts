import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

test.describe('Rebuilt Portfolio (built static site)', () => {
  test('renders corrected record with all seven Work samples and no deleted facts', async ({
    page,
  }) => {
    await page.goto('/');

    const bodyText = await page.locator('body').innerText();
    expect(bodyText).not.toMatch(/8 years experience/i);
    expect(bodyText).not.toMatch(/Northern Trust/i);
    expect(bodyText).not.toMatch(/Lorem ipsum/i);
    expect(bodyText).toContain('Senior Full Stack Engineer at General Motors');
    expect(bodyText).toContain('AI-augmented engineering');

    await expect(page.getByRole('heading', { level: 1 })).toContainText('Ravi');
    await expect(page.getByRole('heading', { level: 1 })).toContainText('Kanculakunta');
    await expect(page.getByRole('link', { name: 'Download Resume PDF' })).toHaveAttribute(
      'href',
      /Ravi_kanculakunta_-Sr_Front_End_Developer\.pdf$/,
    );

    const expectedWork = [
      'AgentLab — AI PR Review Agent',
      'Hydrogen e-Commerce',
      'Design System with Storybook',
      'Exposure',
      'Curry Bowl',
      '3D Planets with React Three Fiber',
      'Brittanica',
    ];
    for (const title of expectedWork) {
      await expect(page.getByRole('link', { name: title })).toBeVisible();
    }
    await expect(page.getByRole('link', { name: 'AgentLab — AI PR Review Agent' })).toHaveAttribute(
      'href',
      'https://ai-agents-lab-jet.vercel.app/',
    );
  });

  test('switches between Overview and Resume views with focus management and #resume deep-link', async ({
    page,
  }) => {
    await page.goto('/');
    await expect(page.locator('#overview')).toBeVisible();
    await expect(page.locator('#resume')).toBeHidden();

    await page.getByRole('link', { name: 'Resume', exact: true }).click();
    await expect(page.locator('#resume')).toBeVisible();
    await expect(page.locator('#overview')).toBeHidden();
    await expect(page.locator('#main')).toBeFocused();

    await expect(page.getByText('AWS Cloud Practitioner')).toBeVisible();
    await expect(page.getByText('Stratford University')).toBeVisible();

    // Direct #resume deep-link
    await page.goto('/#resume');
    await expect(page.locator('#resume')).toBeVisible();
    await expect(page.locator('#overview')).toBeHidden();
  });

  test('remains readable with JavaScript disabled (both views in sequence)', async ({
    browser,
  }) => {
    const context = await browser.newContext({ javaScriptEnabled: false });
    const page = await context.newPage();
    await page.goto('/');

    await expect(page.locator('#overview')).toBeVisible();
    await expect(page.locator('#resume')).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Work samples' })).toBeVisible();
    await expect(page.getByRole('heading', { name: 'Career profile' })).toBeVisible();
    await context.close();
  });

  test('disables scroll transforms under prefers-reduced-motion', async ({ page }) => {
    await page.emulateMedia({ reducedMotion: 'reduce' });
    await page.goto('/');
    await page.mouse.wheel(0, 600);
    await page.waitForTimeout(200);

    const activeTransforms = await page.evaluate(
      () =>
        Array.from(
          document.querySelectorAll<HTMLElement>('[data-hero], [data-drift], .shot img'),
        ).filter((el) => getComputedStyle(el).transform !== 'none').length,
    );
    expect(activeTransforms).toBe(0);
  });

  test('passes WCAG 2.2 AA axe-core checks and has zero horizontal overflow across viewports', async ({
    page,
  }) => {
    for (const viewport of [
      { width: 390, height: 844 },
      { width: 1366, height: 820 },
    ]) {
      await page.setViewportSize(viewport);
      for (const path of ['/', '/#resume']) {
        await page.goto(path);
        if (path === '/') {
          await page.waitForFunction(() => {
            const el = document.querySelector('.intro-body');
            return el ? getComputedStyle(el).opacity === '1' : true;
          });
        }
        const overflow = await page.evaluate(
          () => document.documentElement.scrollWidth - window.innerWidth,
        );
        expect(
          overflow,
          `horizontal overflow at ${viewport.width}px on ${path}`,
        ).toBeLessThanOrEqual(0);

        const results = await new AxeBuilder({ page })
          .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa'])
          .analyze();
        expect(results.violations, `axe violations at ${viewport.width}px on ${path}`).toEqual([]);
      }
    }
  });
});
