import { expect, test } from '@playwright/test';

import NmriumPage from '../NmriumPage/index.js';
import { getTableCell, getTableRows } from '../table.js';

async function open13CFidSpectrum(nmrium: NmriumPage) {
  await nmrium.openDemo('Cytisine', '13C FID', {
    waitFor1DSpectrum: '13C_Cytisin_600_fid',
  });
}

async function clickApply(nmrium: NmriumPage) {
  await nmrium
    .getToolOptions()
    .getByRole('button', { name: 'Apply', exact: true })
    .click();
}

async function apodizationFilter(
  nmrium: NmriumPage,
  { keyboard = false } = {},
) {
  if (keyboard) {
    await nmrium.viewer.moveMouse();
    await nmrium.page.keyboard.press('KeyA');
  } else {
    await nmrium.clickNMRViewerTool('apodization');
  }

  await expect(nmrium.page.getByTestId('apodization-line')).toBeVisible();
  const lineBroadening = nmrium
    .getFiltersList()
    .getByRole('spinbutton', { name: 'Line broadening:' });
  await lineBroadening.fill('2');
  await expect(lineBroadening).toHaveClass(/debounce-end/);

  await clickApply(nmrium);

  await expect(
    nmrium
      .getFiltersList()
      .getByText('Apodization / Window functions', { exact: true }),
  ).toBeVisible();
}

async function zeroFillingFilter(nmrium: NmriumPage) {
  await nmrium.clickNMRViewerTool('zeroFilling');
  await clickApply(nmrium);

  await expect(nmrium.getFiltersList().getByText('Zero Filling')).toBeVisible();
}

async function fourierTransformFilter(nmrium: NmriumPage) {
  await nmrium.clickNMRViewerTool('fft');

  await expect(nmrium.getFiltersList().getByText('FFT')).toBeVisible();
}

async function baselineCorrectionFilter(
  nmrium: NmriumPage,
  { keyboard = false } = {},
) {
  if (keyboard) {
    await nmrium.viewer.moveMouse();
    await nmrium.page.keyboard.press('KeyB');
  } else {
    await nmrium.clickNMRViewerTool('baselineCorrection');
  }
  await clickApply(nmrium);

  await expect(
    nmrium.getFiltersList().getByText('Baseline correction'),
  ).toBeVisible();
}

async function addPeaks(nmrium: NmriumPage, { keyboard = false } = {}) {
  if (keyboard) {
    await nmrium.viewer.moveMouse();
    await nmrium.page.keyboard.press('KeyP');
  } else {
    await nmrium.clickNMRViewerTool('peakPicking');
  }

  await nmrium
    .getToolOptions()
    .getByRole('button', { name: 'Apply to 1 spectra' })
    .click();

  // Wait for the peaks to be picked.
  await expect(nmrium.page.getByTestId('peak-annotation')).not.toHaveCount(0);
}

async function checkPeakNumber(nmrium: NmriumPage, number: number) {
  const peaksTable = nmrium.getPanel('peaksPanel').getByRole('table');
  // The table is virtualized: scroll to the end to render the last peak.
  await peaksTable.hover();
  await nmrium.page.mouse.wheel(0, 100_000);

  const lastPeak = await getTableCell(peaksTable, -1, '#');
  await expect(lastPeak).toHaveText(String(number));
}

test('process 1d FID 13c spectrum', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await open13CFidSpectrum(nmrium);
  await nmrium.clickPanel('processingsPanel');

  await test.step('Apply Apodization filter', async () => {
    await apodizationFilter(nmrium);
  });
  await test.step('Apply Zero filling filter', async () => {
    await zeroFillingFilter(nmrium);
  });
  await test.step('Apply fourier Transform filter', async () => {
    await fourierTransformFilter(nmrium);
  });
  await test.step('Apply phase correction filter', async () => {
    await nmrium.applyPhaseCorrection();
  });
  await test.step('Apply baseline correction filter', async () => {
    await baselineCorrectionFilter(nmrium);
  });
  await test.step('Check horizontal scale domain', async () => {
    await nmrium.assertOneDimensionXScaleDomain(0, 200);
  });
  await test.step('Check filters panel', async () => {
    await expect(nmrium.getFiltersList().getByRole('listitem')).toHaveCount(6);
  });
  await test.step('Check spectrum is displayed', async () => {
    await expect(nmrium.page.getByTestId('spectrum-line')).toBeVisible();
  });
});

test('process 13c spectrum with shortcuts', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await open13CFidSpectrum(nmrium);
  await nmrium.clickPanel('processingsPanel');

  await test.step('Apply Apodization filter', async () => {
    await apodizationFilter(nmrium, { keyboard: true });
  });
  await test.step('Apply Zero filling filter', async () => {
    await zeroFillingFilter(nmrium);
  });
  await test.step('Apply fourier Transform filter', async () => {
    await fourierTransformFilter(nmrium);
  });

  await test.step('Apply phase correction filter', async () => {
    await nmrium.applyPhaseCorrection({ keyboard: true, mode: 'automatic' });
  });
  await test.step('Apply baseline correction filter', async () => {
    await baselineCorrectionFilter(nmrium, { keyboard: true });
  });
  await test.step('Add peaks with default min-max ratio', async () => {
    await addPeaks(nmrium, { keyboard: true });
  });
  await test.step('Check peaks table', async () => {
    await checkPeakNumber(nmrium, 16);
  });
  await test.step('Check filters panel', async () => {
    await expect(nmrium.getFiltersList().getByRole('listitem')).toHaveCount(6);
  });
});

test('Processed spectra filters', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await test.step('Open 13c spectrum', async () => {
    await nmrium.openDemo('Cytisine', 'Processed 13C FID', {
      waitFor1DSpectrum: '13c.fid',
    });
  });
  await test.step('Check filters panel', async () => {
    //Open peaks panel
    await nmrium.clickPanel('processingsPanel');

    await expect(nmrium.getFiltersList().getByRole('listitem')).toHaveCount(6);
  });
});

test('Baseline anchors cannot be added outside of the spectrum', async ({
  page,
}) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Simple spectra', '19F with baseline problems', {
    waitFor1DSpectrum: '19F_baseline_Re',
  });
  await nmrium.clickNMRViewerTool('baselineCorrection');

  const anchors = nmrium.viewer.locator.getByTestId('anchor');
  await expect(anchors).not.toHaveCount(0);
  const initialCount = await anchors.count();

  const { width } = await nmrium.viewer.getBoundingBox();

  // The right margin of the viewer is after the end of the spectrum.
  await nmrium.viewer.locator.click({ position: { x: width - 5, y: 100 } });
  // This click is inside of the spectrum. If the previous one had also added an
  // anchor, there would be two more.
  await nmrium.viewer.locator.click({
    position: { x: width / 2, y: 100 },
  });
  await expect(anchors).toHaveCount(initialCount + 1);
});

test('Exclusion zones', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await test.step('Open Coffee example', async () => {
    await nmrium.openDemo('Multiple spectra', 'Coffee', {
      waitFor1DSpectrum: 'coffee_1316',
    });
  });

  await test.step('activate exclusion zones tool', async () => {
    await nmrium.openGeneralSettings();

    // Click on the tools tab.
    await nmrium.page
      .getByRole('dialog')
      .getByRole('tab', { name: 'Tools', exact: true })
      .click();

    // Enable exclusion zones tool.
    await nmrium.page
      .getByRole('dialog')
      .getByRole('tabpanel')
      .getByLabel('Exclusion zones')
      // it seems tanstack-blueprint checkboxes have issues with `actionability`
      // https://playwright.dev/docs/actionability
      .check({ force: true });

    await nmrium.saveWorkspaceModal('test');
  });

  await test.step('add exclusion zones', async () => {
    // Select exclusion zones tool.
    await nmrium.clickNMRViewerTool('exclusionZones');
    // Add exclusion zones.
    await nmrium.viewer.drawRectangle({
      axis: 'x',
      startX: 100,
      endX: 150,
    });
    // Check that the filters applied to all spectra.
    await expect(nmrium.page.getByTestId('exclusion-zone')).toHaveCount(13);
  });

  await test.step('Check Exclusion Zones filter for the third spectrum', async () => {
    // Select the third spectrum to be sure that the filter is not only applied to the first spectrum.
    await getTableRows(nmrium.getSpectraTable()).nth(2).click();

    await expect(
      nmrium.getFiltersList().getByText('Exclusion zones'),
    ).toBeVisible();
  });

  await test.step('add exclusion zones to the active spectrum', async () => {
    // Select exclusion zones tool.
    await nmrium.clickNMRViewerTool('exclusionZones');

    // Add exclusion zones to the last spectrum which is active from the previous step.
    await nmrium.viewer.drawRectangle({
      axis: 'x',
      startX: 200,
      endX: 220,
    });

    // the number of exclusion zones  should become 14 since the previous count for all spectra is 13
    await expect(nmrium.page.getByTestId('exclusion-zone')).toHaveCount(14);
  });

  // the number of exclusion zones should become 2 since we have one from the previous step
  // (the exclusion zones of the active spectrum are fully opaque, the others are dimmed).
  await expect(
    nmrium.page
      .getByTestId('exclusion-zone')
      .locator('rect[style*="opacity: 1"]'),
  ).toHaveCount(2);
});
