import type { Locator } from '@playwright/test';
import { expect } from '@playwright/test';

/**
 * Assert that an SVG path is drawn with some real data: relatively long description
 * and no NaN value.
 * @param path - The locator of the `<path>` element.
 */
export async function expectPathToBeDrawn(path: Locator) {
  await expect(path).toHaveAttribute('d', /^(?!.*NaN).{1000,}$/s);
}
