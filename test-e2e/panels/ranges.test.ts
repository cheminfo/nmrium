import { expect, test } from '@playwright/test';

import NmriumPage from '../NmriumPage/index.js';
import type { BoundingBox } from '../playwright_types.js';
import { getTableCell, getTableRows } from '../table.js';

async function addRange(
  nmrium: NmriumPage,
  startX: number,
  endX: number,
  count: number,
) {
  await nmrium.viewer.drawRectangle({
    axis: 'x',
    startX,
    endX,
  });
  await expect(nmrium.page.getByTestId(`range`)).toHaveCount(count);
}

/**
 * Get a cell of the first zone in the zones table.
 * @param nmrium - The NMRium page.
 * @param index - 1 for the F2 (direct) dimension, 2 for the F1 (indirect) dimension.
 */
function zoneCell(nmrium: NmriumPage, index: 1 | 2) {
  return getTableRows(nmrium.getPanel('zonesPanel').getByRole('table'))
    .first()
    .getByRole('cell')
    .nth(index);
}

/**
 * Edit the chemical shift of the first zone in the zones table.
 * @param nmrium - The NMRium page.
 * @param index - 1 for the F2 (direct) dimension, 2 for the F1 (indirect) dimension.
 * @param value - The new chemical shift.
 */
async function editZoneCell(nmrium: NmriumPage, index: 1 | 2, value: number) {
  const cell = zoneCell(nmrium, index);
  // Clicking on the cell replaces its text with an input.
  await cell.click();
  const input = cell.getByRole('spinbutton');
  await input.fill(String(value));
  await input.press('Enter');
}

async function shiftSignal(nmrium: NmriumPage) {
  const signalColumnLocator = await getTableCell(
    nmrium.getPanel('rangesPanel').getByRole('table'),
    0,
    'δ (ppm)',
  );

  await signalColumnLocator.dblclick();
  const inputLocator = signalColumnLocator.getByRole('spinbutton');
  await inputLocator.selectText();
  await inputLocator.fill('100');
  await inputLocator.press('Enter');
  const trackerLocator = nmrium.viewer.horizontalAxis.getByText('100', {
    exact: true,
  });
  await expect(trackerLocator).toHaveCount(1);
}

async function simulateResizeWithoutChange(nmrium: NmriumPage) {
  const rightResizer = nmrium.page
    .getByTestId('range')
    .nth(0)
    .getByTestId('resizer-handle-right');

  await rightResizer.dblclick();

  await expect(nmrium.page.getByTestId(`range`)).toHaveCount(2);
}

async function resizeRange(nmrium: NmriumPage) {
  const rightResizer = nmrium.page
    .getByTestId('range')
    .nth(0)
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

  await nmrium.page.mouse.move(handleX + 10, handleY, { steps: 15 });
  await nmrium.page.mouse.up();

  const greenArea = nmrium.page
    .getByTestId('range')
    .nth(0)
    .locator('rect')
    .nth(0);

  // Wait for the range to be rendered with its new size.
  await expect(async () => {
    const { width } = (await greenArea.boundingBox()) as BoundingBox;
    expect(width).toBeGreaterThan(19);
    expect(width).toBeLessThanOrEqual(22);
  }).toPass();
}

async function deleteRange(nmrium: NmriumPage) {
  const rangeLocator = nmrium.page.getByTestId('range').first();
  await rangeLocator.hover();
  await nmrium.page.keyboard.press('Delete');
  await expect(nmrium.page.getByTestId('range')).toHaveCount(1);
}

test('Should ranges Add/resize/delete', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.open1D();

  // Select range tool.
  await nmrium.clickNMRViewerTool('rangePicking');

  await test.step('Add ranges', async () => {
    // Add two ranges.
    // The first range should find a signal.
    await addRange(nmrium, 82, 92, 1);
    // The second range should be on the noise and find no signal.
    await addRange(nmrium, 155, 175, 2);
  });

  await test.step('Clicking and subsequently releasing the resizing action should not crash or add a new range', async () => {
    await simulateResizeWithoutChange(nmrium);
  });

  await test.step('resize one of the ranges', async () => {
    //test resize the first range
    await resizeRange(nmrium);
  });

  await test.step('Shift Signal', async () => {
    //test resize the first range
    await shiftSignal(nmrium);
  });

  await test.step('delete one of the ranges', async () => {
    // test delete the second range
    await deleteRange(nmrium);
  });
});

test('Automatic ranges detection should work', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.open1D();

  //select range tool
  await nmrium.clickNMRViewerTool('rangePicking');

  //apply auto ranges detection
  await nmrium
    .getToolOptions()
    .getByRole('button', { name: 'Auto ranges picking', exact: true })
    .click();

  await expect(nmrium.page.getByTestId('range')).toHaveCount(10);
  const ranges = getTableRows(
    nmrium.getPanel('rangesPanel').getByRole('table'),
  );

  const rangesData = [
    { s: '1.77', r: '1.15' },
    { s: '1.95', r: '2.04' },
  ];

  const testPromises: Array<Promise<void>> = [];
  for (const [i, { s, r }] of rangesData.entries()) {
    const range = ranges.nth(i);
    testPromises.push(
      expect(range).toBeVisible(),
      expect(range).toContainText(s),
      expect(range).toContainText(r),
    );
  }
  await Promise.all(testPromises);
});

test('Publication string is visible after automatic ranges detection', async ({
  page,
}) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.open1D();
  await nmrium.clickNMRViewerTool('rangePicking');
  await nmrium
    .getToolOptions()
    .getByRole('button', { name: 'Auto ranges picking' })
    .click();
  await expect(nmrium.page.getByTestId('range')).toHaveCount(10);

  await nmrium
    .getPanelToolbarButton('rangesPanel', 'Display publication string')
    .click();
  const publicationString = nmrium.page.getByTestId('publication-string');
  await expect(publicationString).toBeVisible();
  await expect(publicationString).toHaveText(
    '1H NMR (600 MHz): δ 1.77 (1H, br s), 1.95 (2H, t, J = 3.29 Hz), 2.33 (1H, m), 2.91 (1H, dt, J = 3.06, 2.47 Hz), 3.01 (4H, m), 3.84 (1H, ddd, J = 15.48, 6.68, 1.24 Hz), 4.04 (1H, d, J = 15.50 Hz), 6.01 (1H, ddd, J = 6.94, 1.47, 0.54 Hz), 6.34 (1H, dd, J = 9.02, 1.35 Hz), 7.30 (1H, m).',
  );
  await test.step('Hide and show the publication string', async () => {
    await nmrium
      .getPanelToolbarButton('rangesPanel', 'Hide publication string')
      .click();
    await expect(publicationString).toBeHidden();
    await nmrium
      .getPanelToolbarButton('rangesPanel', 'Display publication string')
      .click();
    await expect(publicationString).toBeVisible();
  });

  await test.step('Hide the publication string when all ranges are removed', async () => {
    await nmrium
      .getPanelToolbarButton('rangesPanel', 'Delete All Ranges')
      .click();
    await nmrium.page.getByRole('button', { name: 'Yes', exact: true }).click();
    await expect(nmrium.page.getByTestId('range')).toHaveCount(0);
    await expect(publicationString).toBeHidden();
  });
});

test('Multiplicity should be visible', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await test.step('Open FULL ethylbenzene 2D spectrum', async () => {
    await nmrium.openDemo('Simple spectra', 'FULL ethylbenzene');
  });

  // switch to 1H tab.
  await nmrium.getSpectraTab('1H').click();

  await test.step('Apply auto ranges', async () => {
    //select range tool
    await nmrium.clickNMRViewerTool('rangePicking');

    //apply auto ranges detection
    await nmrium
      .getToolOptions()
      .getByRole('button', { name: 'Auto ranges picking', exact: true })
      .click();
  });

  await test.step('Check multiplicity tree tool', async () => {
    // Show multiplicity trees.
    await nmrium
      .getPanelToolbarButton(
        'rangesPanel',
        'Show multiplicity trees in spectrum',
        { pressed: false },
      )
      .click();

    // Check that the multiplicity tree btn is on
    await expect(
      nmrium.getPanelToolbarButton(
        'rangesPanel',
        'Hide multiplicity trees in spectrum',
        { pressed: true },
      ),
    ).toBeVisible();

    // Check multiplicity tree is visible.
    await expect(nmrium.page.getByTestId('multiplicity-tree')).not.toHaveCount(
      0,
    );
  });

  await test.step('Check that multiplicity tree btn save state', async () => {
    // Change spectra to 2D
    await nmrium.getSpectraTab('1H,1H').click();
    // Return to 1D spectra
    await nmrium.getSpectraTab('1H').click();

    // Check that MultiplicityTree btn still on
    await expect(
      nmrium.getPanelToolbarButton(
        'rangesPanel',
        'Hide multiplicity trees in spectrum',
      ),
    ).toBeVisible();
  });
});

test('Range state', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await test.step('Open FULL ethylbenzene 2D spectrum', async () => {
    await nmrium.openDemo('Various formats', 'Linked jcamp');
  });

  // switch to 1H tab.
  await nmrium.getSpectraTab('1H').click();

  await test.step('Apply auto ranges', async () => {
    // Select range tool.
    await nmrium.clickNMRViewerTool('rangePicking');
    // Apply auto ranges detection.
    await nmrium
      .getToolOptions()
      .getByRole('button', { name: 'Auto ranges picking', exact: true })
      .click();
  });

  await test.step('Active range tools', async () => {
    // Check that the peaks button is off.
    await expect(
      nmrium.getPanelToolbarButton('rangesPanel', 'Show peaks'),
    ).toHaveAttribute('aria-pressed', 'false');
    // Check that the integrals button is off.
    await expect(
      nmrium.getPanelToolbarButton('rangesPanel', 'Show integrals'),
    ).toHaveAttribute('aria-pressed', 'false');
    // Check that the multiplicity tree button is off.
    await expect(
      nmrium.getPanelToolbarButton(
        'rangesPanel',
        'Show multiplicity trees in spectrum',
      ),
    ).toHaveAttribute('aria-pressed', 'false');

    // Check peaks within ranges are hidden
    await expect(nmrium.page.getByTestId('range-peak-annotation')).toBeHidden();
    // Check integrals within ranges are hidden
    await expect(nmrium.page.getByTestId('range-integral')).toBeHidden();

    // Check multiplicity tree.
    await expect(nmrium.page.getByTestId('multiplicity-tree')).toBeHidden();

    // Show peaks.
    await nmrium.getPanelToolbarButton('rangesPanel', 'Show peaks').click();

    // Show integrals.
    await nmrium.getPanelToolbarButton('rangesPanel', 'Show integrals').click();

    // Show multiplicity trees
    await nmrium
      .getPanelToolbarButton(
        'rangesPanel',
        'Show multiplicity trees in spectrum',
      )
      .click();

    // Check that the multiplicity tree btn is on
    await expect(
      nmrium.getPanelToolbarButton(
        'rangesPanel',
        'Hide multiplicity trees in spectrum',
      ),
    ).toHaveAttribute('aria-pressed', 'true');
    // Check peaks within ranges are visible
    await expect(
      nmrium.page.getByTestId('range-peak-annotation'),
    ).not.toHaveCount(0);
    // Check integrals within ranges are visible
    await expect(nmrium.page.getByTestId('range-integral')).not.toHaveCount(0);
    // Check multiplicity tree is visible
    await expect(nmrium.page.getByTestId('multiplicity-tree')).not.toHaveCount(
      0,
    );
  });
  await test.step('Check that first spectrum range state saved', async () => {
    // Change spectra
    await getTableRows(nmrium.getSpectraTable()).nth(0).click();
    // Change spectra
    await getTableRows(nmrium.getSpectraTable()).nth(1).click();
    // Check that the peaks btn is not active
    await expect(
      nmrium.getPanelToolbarButton('rangesPanel', 'Hide peaks'),
    ).toHaveAttribute('aria-pressed', 'true');
    // Check that the integrals btn is not active
    await expect(
      nmrium.getPanelToolbarButton('rangesPanel', 'Hide integrals'),
    ).toHaveAttribute('aria-pressed', 'true');
    // Check that the multiplicity tree btn is on
    await expect(
      nmrium.getPanelToolbarButton(
        'rangesPanel',
        'Hide multiplicity trees in spectrum',
      ),
    ).toHaveAttribute('aria-pressed', 'true');

    // Check range peaks
    await expect(
      nmrium.page.getByTestId('range-peak-annotation'),
    ).not.toHaveCount(0);
    // Check range integrals
    await expect(nmrium.page.getByTestId('range-integral')).not.toHaveCount(0);
    // Check multiplicity tree is visible
    await expect(nmrium.page.getByTestId('multiplicity-tree')).not.toHaveCount(
      0,
    );
  });
});

test('Auto peak picking on all spectra', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await test.step('Open FULL ethylbenzene 2D spectrum', async () => {
    await nmrium.openDemo('Cytisine', 'Full cytisine', {
      waitFor2DSpectrumContours: true,
    });
  });

  await test.step('Check spectrum tabs', async () => {
    await expect(nmrium.getSpectraTabs()).toHaveText([
      '1H',
      '13C',
      '1H,1H',
      '1H,13C',
    ]);
  });

  await test.step('Apply automatic picking', async () => {
    // Click on the automatic ranges button.
    await nmrium
      .getPanelToolbarButton(
        'spectraPanel',
        'Automatic ranges/zones picking for all spectra',
      )
      .click();
    await nmrium.page.hover('body');
  });

  await test.step("Check 1H spectrum's ranges", async () => {
    // switch to 1H tab.
    await nmrium.getSpectraTab('1H').click();
    await expect(nmrium.page.getByTestId('range')).toHaveCount(10);
    await expect(
      nmrium.getPanel('rangesPanel').getByText('[ 10 ]', { exact: true }),
    ).toBeVisible();
  });

  await test.step("Check 13C spectrum's ranges", async () => {
    // switch to 13C tab.
    await nmrium.getSpectraTab('13C').click();
    await expect(nmrium.page.getByTestId('range')).toHaveCount(17);
    await expect(
      nmrium.getPanel('rangesPanel').getByText('[ 17 ]', { exact: true }),
    ).toBeVisible();
  });

  await test.step("Check 1H,1H spectrum's ranges", async () => {
    // switch to 1H,1H tab.
    await nmrium.getSpectraTab('1H,1H').click();
    //open zones panel
    await nmrium.clickPanel('zonesPanel');
    await expect(nmrium.page.locator('.zone')).toHaveCount(41);
    await expect(
      nmrium.getPanel('zonesPanel').getByText('[ 41 ]', { exact: true }),
    ).toBeVisible();
  });

  await test.step("Check 1H,13C spectrum's ranges", async () => {
    // switch to 1H,13C tab.
    await nmrium.getSpectraTab('1H,13C').click();
    await expect(nmrium.page.locator('.zone')).toHaveCount(15);
    await expect(
      nmrium.getPanel('zonesPanel').getByText('[ 15 ]', { exact: true }),
    ).toBeVisible();

    await getTableRows(nmrium.getSpectraTable()).nth(1).click();
    await expect(nmrium.page.locator('.zone')).toHaveCount(44);
    await expect(
      nmrium.getPanel('zonesPanel').getByText('[ 44 ]', { exact: true }),
    ).toBeVisible();
  });
});

test('2D spectra reference change', async ({ page }) => {
  const xAxisDefault = [1, 2, 3, 4, 5, 6, 7, 8];
  const yAxisDefault = [0, 20, 40, 60, 80, 100, 120, 140, 160];
  const nmrium = await NmriumPage.create(page);
  await test.step('Open 2D spectrum', async () => {
    await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
      waitFor2DSpectrumContours: 'HSQC_Cytisin',
    });

    await expect(
      nmrium.viewer.horizontalAxis.getByTestId('axis-primary-tick-label'),
    ).toContainText(xAxisDefault.map(String));
    await expect(
      nmrium.viewer.verticalAxis.getByTestId('axis-primary-tick-label'),
    ).toContainText(yAxisDefault.map(String));
  });

  await test.step('Auto zone picking', async () => {
    await nmrium.clickNMRViewerTool('zonePicking');
    await nmrium
      .getToolOptions()
      .getByRole('button', { name: 'Auto Zones Picking', exact: true })
      .click();
  });

  await test.step("Check spectrum's zones", async () => {
    await expect(nmrium.page.locator('.zone')).toHaveCount(15);
    await expect(
      nmrium.getPanel('zonesPanel').getByText('[ 15 ]', { exact: true }),
    ).toBeVisible();

    await expect(zoneCell(nmrium, 1)).toHaveText('2.91');
    await expect(zoneCell(nmrium, 2)).toHaveText('35.62');
  });

  await test.step('Change reference', async () => {
    const x = 1000;
    const y = 2000;
    await editZoneCell(nmrium, 1, x);
    await editZoneCell(nmrium, 2, y);

    await expect(zoneCell(nmrium, 1)).toHaveText(x.toFixed(2));
    await expect(zoneCell(nmrium, 2)).toHaveText(y.toFixed(2));

    const xShift = 997;
    const yShift = 1960;
    const newXAxis = xAxisDefault.map((n) => String(n + xShift));
    const newYAxis = yAxisDefault.map((n) => String(n + yShift));
    await expect(
      nmrium.viewer.horizontalAxis.getByTestId('axis-primary-tick-label'),
    ).toContainText(newXAxis);
    await expect(
      nmrium.viewer.verticalAxis.getByTestId('axis-primary-tick-label'),
    ).toContainText(newYAxis);
  });
});
