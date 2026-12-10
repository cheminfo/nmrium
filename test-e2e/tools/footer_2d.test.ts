import type { Locator } from '@playwright/test';
import { expect, test } from '@playwright/test';

import NmriumPage from '../NmriumPage/index.js';

test('2D footer values should follow the pointer', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  const { viewer } = nmrium;

  async function readValue(label: string, x: number, y: number) {
    await viewer.moveMouse({ x, y });
    return getFooterValue(viewer.locator, label).textContent({ timeout: 1000 });
  }

  /**
   * Assert which pointer movements change a value of the footer.
   * It is retried because the footer is rendered after the mouse has moved.
   */
  async function expectValueToFollow(
    label: string,
    position: { x: number; y: number },
    expected: { horizontal: boolean; vertical: boolean },
  ) {
    const { x, y } = position;
    await expect(async () => {
      const initial = await readValue(label, x, y);
      const movedRight = await readValue(label, x + 40, y);
      const movedDown = await readValue(label, x, y + 40);
      expect({
        horizontal: movedRight !== initial,
        vertical: movedDown !== initial,
      }).toStrictEqual(expected);
    }).toPass({ timeout: 10_000 });
  }

  // The traces are displayed in the first 100 pixels of each axis.
  await test.step('Main area', async () => {
    const position = { x: 300, y: 300 };
    await expectValueToFollow('F2', position, {
      horizontal: true,
      vertical: false,
    });
    await expectValueToFollow('F1', position, {
      horizontal: false,
      vertical: true,
    });
    await expectValueToFollow('Intensity', position, {
      horizontal: true,
      vertical: true,
    });
  });

  await test.step('Top trace', async () => {
    const position = { x: 300, y: 30 };
    const expected = { horizontal: true, vertical: false };
    await expectValueToFollow('F2', position, expected);
    await expectValueToFollow('Intensity', position, expected);
    await expect(getFooterValue(viewer.locator, 'F1')).toBeHidden();
  });

  await test.step('Left trace', async () => {
    // The trace is rotated: its chemical shift axis is vertical.
    const position = { x: 30, y: 300 };
    const expected = { horizontal: false, vertical: true };
    await expectValueToFollow('F1', position, expected);
    await expectValueToFollow('Intensity', position, expected);
    await expect(getFooterValue(viewer.locator, 'F2')).toBeHidden();
  });
});

test('2D footer should be empty in the corner between the traces', async ({
  page,
}) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  await expectEmptyFooter(nmrium, { x: 30, y: 30 });
});

test('2D footer should work with the slicing tool', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  const { viewer } = nmrium;
  const labels = ['F2', 'F1', 'Intensity'];
  const readValues = async () => {
    await viewer.moveMouse({ x: 300, y: 300 });
    return Promise.all(
      labels.map((label) =>
        getFooterValue(viewer.locator, label).textContent({ timeout: 1000 }),
      ),
    );
  };

  await test.step('Same values as with the zoom tool', async () => {
    // Wait for the footer to be rendered at the final position of the mouse.
    await readValues();
    const zoomValues = await readValues();

    await nmrium.clickNMRViewerTool('slicing');
    await expect.poll(readValues).toStrictEqual(zoomValues);
  });

  await test.step('Empty over the slices', async () => {
    await expectEmptyFooter(nmrium, { x: 300, y: 30 });
    await expectEmptyFooter(nmrium, { x: 30, y: 300 });
  });
});

test('2D footer should be empty over the margins of a FID', async ({
  page,
}) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Various formats', 'Bruker Directory 2D FIDs');
  await expect(
    nmrium.viewer.twoDData.getByRole('group', {
      name: 'FID data',
      exact: true,
    }),
  ).toBeVisible();

  await expectEmptyFooter(nmrium, { x: 300, y: 30 });
  await expectEmptyFooter(nmrium, { x: 30, y: 300 });
});

async function expectEmptyFooter(
  nmrium: NmriumPage,
  position: { x: number; y: number },
) {
  const { viewer } = nmrium;
  const intensity = getFooterValue(viewer.locator, 'Intensity');

  // Start from the main area, where the values are displayed.
  await viewer.moveMouse({ x: 300, y: 300 });
  await expect(intensity).toBeVisible();

  await viewer.moveMouse(position);
  await expect(intensity).toBeHidden({ timeout: 5000 });
}

function getFooterValue(viewer: Locator, label: string) {
  // The value is displayed next to its label.
  return viewer
    .getByText(new RegExp(`^${label} .*:$`))
    .locator('xpath=following-sibling::span[1]');
}
