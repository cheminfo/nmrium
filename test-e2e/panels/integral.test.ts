import { expect, test } from '@playwright/test';

import NmriumPage from '../NmriumPage/index.js';
import type { BoundingBox } from '../playwright_types.js';
import { expectPathToBeDrawn } from '../svg.ts';

async function addIntegral(
  nmrium: NmriumPage,
  startX: number,
  endX: number,
  childIndex: number,
) {
  await nmrium.viewer.drawRectangle({
    axis: 'x',
    startX,
    endX,
  });

  // Should have integral with at least 1000 points
  await expect(nmrium.page.getByTestId('integral')).toHaveCount(childIndex + 1);
  await expectPathToBeDrawn(
    nmrium.page.getByTestId('integral').nth(childIndex).locator('path').first(),
  );
}

async function resizeIntegral(nmrium: NmriumPage) {
  const rightResizer = nmrium.page
    .getByTestId('integral')
    .first()
    .getByTestId('resizer-handle-right');

  const {
    x,
    height,
    width: DragElementWidth,
  } = (await rightResizer.boundingBox()) as BoundingBox;
  await nmrium.page.mouse.move(x + DragElementWidth / 2, height / 2, {
    steps: 15,
  });

  await nmrium.page.mouse.down({ button: 'left' });

  await nmrium.page.mouse.move(x + DragElementWidth / 2 + 20, height / 2, {
    steps: 15,
  });
  await nmrium.page.mouse.up();

  const path = (await nmrium.page
    .getByTestId('integral')
    .first()
    .locator('path')
    .first()
    .getAttribute('d')) as string;

  expect(path.length).toBeGreaterThan(1000);
  expect(path).not.toContain('NaN');

  const container = nmrium.page
    .getByTestId('integral')
    .first()
    .locator('rect')
    .first();
  const { width } = (await container.boundingBox()) as BoundingBox;
  expect(width).toBe(41);
}

async function deleteIntegral(nmrium: NmriumPage) {
  const container = nmrium.page.getByTestId('integral').first();
  await container.hover();
  await nmrium.page.keyboard.press('Delete');
  await expect(nmrium.page.getByTestId('integral')).toHaveCount(1);
}

test('Should Integrals Add/resize/delete', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.open1D();
  await nmrium.clickNMRViewerTool('integral');

  await test.step('Add integrals ', async () => {
    // Test add two integrals
    await addIntegral(nmrium, 50, 70, 0);
    await addIntegral(nmrium, 110, 130, 1);

    await expect(nmrium.page.getByTestId('integral')).toHaveCount(2);
  });

  await test.step('Resize one of the integrals ', async () => {
    // Test resize the first integral
    await resizeIntegral(nmrium);
  });

  await test.step('Delete one of the integrals ', async () => {
    // Test delete the first integral
    await deleteIntegral(nmrium);
  });
});
