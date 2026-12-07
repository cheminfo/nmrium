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
    y,
    height,
    width: dragElementWidth,
  } = (await rightResizer.boundingBox()) as BoundingBox;
  const handleX = x + dragElementWidth / 2;
  const handleY = y + height / 2;
  await nmrium.page.mouse.move(handleX, handleY, { steps: 15 });

  await nmrium.page.mouse.down({ button: 'left' });

  await nmrium.page.mouse.move(handleX + 20, handleY, { steps: 15 });
  await nmrium.page.mouse.up();

  const container = nmrium.page
    .getByTestId('integral')
    .first()
    .locator('rect')
    .first();
  // Wait for the integral to be rendered with its new size.
  await expect
    .poll(async () => {
      const boundingBox = await container.boundingBox();
      return boundingBox?.width;
    })
    .toBe(41);

  await expectPathToBeDrawn(
    nmrium.page.getByTestId('integral').first().locator('path').first(),
  );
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
