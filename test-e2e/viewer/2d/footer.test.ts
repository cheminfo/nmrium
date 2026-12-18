import type { Locator } from '@playwright/test';
import { expect, test } from '@playwright/test';

import type { NmriumPageViewer } from '../../NmriumPage/NmriumPageViewer.ts';
import NmriumPage from '../../NmriumPage/index.ts';

interface Point {
  x: number;
  y: number;
}

/**
 * Values of the footer, by label, without their unit.
 */
type FooterValues = Record<string, string>;

const mainPosition: Point = { x: 300, y: 300 };
// The footer is empty in the corner between the traces.
const cornerPosition: Point = { x: 30, y: 30 };

test('2D footer values should follow the pointer', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  const { viewer } = nmrium;

  await test.step('Main area', async () => {
    await expectFooterToFollow(viewer, mainPosition, {
      'F2 ( 1H )': { horizontal: true, vertical: false },
      'F1 ( 13C )': { horizontal: false, vertical: true },
      Intensity: { horizontal: true, vertical: true },
    });
  });

  await test.step('Top trace', async () => {
    await expectFooterToFollow(
      viewer,
      { x: 300, y: 30 },
      {
        'F2 ( 1H )': { horizontal: true, vertical: false },
        Intensity: { horizontal: true, vertical: false },
      },
    );
  });

  await test.step('Left trace', async () => {
    await expectFooterToFollow(
      viewer,
      { x: 30, y: 300 },
      {
        'F1 ( 13C )': { horizontal: false, vertical: true },
        Intensity: { horizontal: false, vertical: true },
      },
    );
  });
});

test('2D footer should display the right values', async ({
  page,
  browserName,
}) => {
  test.skip(
    browserName === 'webkit',
    'The viewer is 1px taller in WebKit, which changes the values at a given position.',
  );

  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  const { viewer } = nmrium;

  await test.step('Main area', async () => {
    expect(await readFooter(viewer, mainPosition)).toStrictEqual({
      'F2 ( 1H )': '5.26',
      'F1 ( 13C )': '53.27',
      Intensity: '232186',
    });
  });

  await test.step('Top trace', async () => {
    expect(await readFooter(viewer, { x: 300, y: 30 })).toStrictEqual({
      'F2 ( 1H )': '5.26',
      Intensity: '-15477.06',
    });
  });

  await test.step('Left trace', async () => {
    expect(await readFooter(viewer, { x: 30, y: 300 })).toStrictEqual({
      'F1 ( 13C )': '53.27',
      Intensity: '1.14e+6',
    });
  });
});

test('2D footer values should match the pointer label', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  const { viewer } = nmrium;

  const values = await readFooter(viewer, mainPosition);
  await expect(viewer.locator.getByTestId('xy-pointer-label')).toHaveText(
    `${values['F2 ( 1H )']},${values['F1 ( 13C )']}`,
  );
});

test('2D footer should be empty in the corner between the traces', async ({
  page,
}) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  await expectEmptyFooter(nmrium.viewer, cornerPosition);
});

test('2D footer should work with the slicing tool', async ({ page }) => {
  const nmrium = await NmriumPage.create(page);
  await nmrium.openDemo('Cytisine', 'HSQC cytisine + 1D spectra', {
    waitFor2DSpectrumContours: 'HSQC_Cytisin',
  });

  const { viewer } = nmrium;

  await test.step('Same values as with the zoom tool', async () => {
    const zoomValues = await readFooter(viewer, mainPosition);
    await nmrium.clickNMRViewerTool('slicing');
    expect(await readFooter(viewer, mainPosition)).toStrictEqual(zoomValues);
  });

  await test.step('Empty over the slices', async () => {
    await expectEmptyFooter(viewer, { x: 300, y: 30 });
    await expectEmptyFooter(viewer, { x: 30, y: 300 });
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

  await expectEmptyFooter(nmrium.viewer, { x: 300, y: 30 });
  await expectEmptyFooter(nmrium.viewer, { x: 30, y: 300 });
});

/**
 * Assert which values of the footer change when the pointer moves 40px to
 * the right, and 40px down. The keys of `expected` are the labels that must
 * be displayed.
 */
async function expectFooterToFollow(
  viewer: NmriumPageViewer,
  position: Point,
  expected: Record<string, { horizontal: boolean; vertical: boolean }>,
) {
  const { x, y } = position;
  const initial = await readFooter(viewer, position);
  const movedRight = await readFooter(viewer, { x: x + 40, y });
  const movedDown = await readFooter(viewer, { x, y: y + 40 });

  // The same items must be displayed, otherwise a missing value would count
  // as a change.
  const labels = Object.keys(expected);
  expect(Object.keys(initial)).toStrictEqual(labels);
  expect(Object.keys(movedRight)).toStrictEqual(labels);
  expect(Object.keys(movedDown)).toStrictEqual(labels);

  const changes = Object.fromEntries(
    Object.entries(initial).map(([label, value]) => [
      label,
      {
        horizontal: movedRight[label] !== value,
        vertical: movedDown[label] !== value,
      },
    ]),
  );
  expect(changes).toStrictEqual(expected);
}

/**
 * Read the values of the footer with the pointer at a position.
 *
 * The footer is rendered after the pointer moves. To be sure that it is
 * rendered for this position, the pointer starts from the corner between the
 * traces, where the footer is empty, and moves to the position in a single
 * step: the footer can only be displayed again by the render for this position.
 */
async function readFooter(
  viewer: NmriumPageViewer,
  position: Point,
): Promise<FooterValues> {
  const pointerInformation = getPointerInformation(viewer.locator);

  await viewer.moveMouse({ ...cornerPosition, steps: 1 });
  await expect(pointerInformation).toBeHidden();
  await viewer.moveMouse({ ...position, steps: 1 });
  await expect(pointerInformation).toBeVisible();

  // Nothing renders the footer again until the pointer moves.
  const items = await pointerInformation.getByTestId('footer-info-item').all();
  const texts = await Promise.all(items.map((item) => item.textContent()));
  return Object.fromEntries(
    texts.map((text) => {
      const [label, value] = (text ?? '').split(': ', 2);
      return [label, value.replace(/ppm$/, '')];
    }),
  );
}

async function expectEmptyFooter(viewer: NmriumPageViewer, position: Point) {
  const pointerInformation = getPointerInformation(viewer.locator);

  // Start from the main area, where the values are displayed. Moving in a
  // single step ensures that the footer can only be hidden by the render for
  // the final position.
  await viewer.moveMouse({ ...mainPosition, steps: 1 });
  await expect(pointerInformation).toBeVisible();

  await viewer.moveMouse({ ...position, steps: 1 });
  await expect(pointerInformation).toBeHidden();
}

function getPointerInformation(viewer: Locator) {
  return viewer.getByRole('group', {
    name: 'Pointer information',
    exact: true,
  });
}
