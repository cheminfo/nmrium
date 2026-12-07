import { test } from '@playwright/test';

import NmriumPage from '../NmriumPage/index.js';
import { expectPathToBeDrawn } from '../svg.ts';

test('Slicing too should show 1d (horizontal and vertical) traces', async ({
  page,
}) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.open2D();

  await nmrium.clickNMRViewerTool('slicing');

  await nmrium.viewer.moveMouse({ x: 200, y: 200 });

  await expectPathToBeDrawn(
    nmrium.page
      .getByRole('img', { name: 'Horizontal slice' })
      .locator('path')
      .first(),
  );

  await expectPathToBeDrawn(
    nmrium.page
      .getByRole('img', { name: 'Vertical slice' })
      .locator('path')
      .first(),
  );
});
