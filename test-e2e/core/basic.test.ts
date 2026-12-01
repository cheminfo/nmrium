import { expect, test } from '@playwright/test';

import NmriumPage from '../NmriumPage/index.js';
import { expectPathToBeDrawn } from '../svg.ts';

test('should load and display the 1D and 2D spectrum', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  expect(await nmrium.page.title()).toBe('NMRium');

  await nmrium.openDemo('Simple spectra', 'FULL ethylbenzene');

  //switch to 1d
  await nmrium.getSpectraTab('1H').click();

  await expectPathToBeDrawn(
    nmrium.viewer.oneDData.getByTestId('spectrum-line'),
  );

  //switch to 2d
  await nmrium.getSpectraTab('1H,1H').click();

  const spectrumLineLocator = nmrium.page.getByTestId('spectrum-line').nth(0);

  await expect(spectrumLineLocator).toBeVisible();
});

test('check callbacks count', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);

  await nmrium.openDemo('Props debug', 'Callback - Full cytisine');
  await expect(nmrium.viewer.graph).toBeVisible();

  const dataCount = nmrium.page.getByTestId('data-count');
  const viewCount = nmrium.page.getByTestId('view-count');

  await expect(dataCount).toContainText('0');
  await expect(viewCount).toContainText(/[2-7]/);

  //switch to 1d
  await nmrium.getSpectraTab('1H').click();

  //test to 1d
  await expectPathToBeDrawn(
    nmrium.viewer.oneDData.getByTestId('spectrum-line'),
  );

  await expect(dataCount).toContainText('0');
  await expect(viewCount).toContainText(/[3-7]/);

  const spectrumLineLocator = nmrium.page.getByTestId('spectrum-line').nth(0);

  await expect(spectrumLineLocator).toBeVisible();
});
