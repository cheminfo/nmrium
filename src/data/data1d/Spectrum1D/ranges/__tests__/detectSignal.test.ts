import { generateSpectrum } from 'spectrum-generator';
import { expect, test } from 'vitest';

import detectSignals from '../detectSignals.js';

const from = 0.98;
const to = 1.02;
const frequency = 400;
const BASELINE_PAD = 0.1;

const DELTA = 1; // ppm, chemical shift of the multiplet
const COUPLING = 7.2; // Hz
const LINE_WIDTH = 0.002; // ppm, half-height width of one line
const AMPLITUDE = 1e5; // intensity of the outer lines (the central one is twice)
const NB_POINTS = 2048;

test('lineBroadening: simple x, re, im to 1 Hz exp.', () => {
  const data = generateTriplet({});
  const result = detectSignals(data, { from, to, frequency, nucleus: '1H' })[0];
  expect(result?.multiplicity).toBe('t');
  expect(result?.delta).toBeCloseTo(1, 3);
  expect(result?.js[0].coupling).toBeCloseTo(7.2, 2);
});

test('baseline correction: subtracts the endpoint line when the whole range stays above it', () => {
  const data = generateTriplet({ offset: 1000 });
  const result = detectSignals(data, {
    from: 0.96,
    to: 1.04,
    frequency,
    nucleus: '1H',
  })[0];
  expect(result?.multiplicity).toBe('t');
  expect(result?.delta).toBeCloseTo(1, 3);
  expect(result?.js[0].coupling).toBeCloseTo(7.2, 2);
});

test('baseline correction: subtracts a linear baseline without touching the multiplet', () => {
  const data = generateTriplet({ rise: 2000 });
  const result = detectSignals(data, {
    from: 0.96,
    to: 1.04,
    frequency,
    nucleus: '1H',
  })[0];
  expect(result?.multiplicity).toBe('t');
  expect(result?.delta).toBeCloseTo(1, 3);
  expect(result?.js[0].coupling).toBeCloseTo(7.2, 2);
});

test('baseline correction: do not subtract baseline if the roi data cross the endpoint line', () => {
  const data = generateTriplet({});
  const result = detectSignals(data, {
    from: 0.98,
    to: 1.02,
    frequency,
    nucleus: '1H',
  })[0];
  expect(result?.multiplicity).toBe('t');
  expect(result?.delta).toBeCloseTo(1, 3);
  expect(result?.js[0].coupling).toBeCloseTo(7.2, 2);
});

/**
 * Synthesizes the same triplet (delta 1, J = 7.2 Hz at 400 MHz) on a window
 * padded by `BASELINE_PAD` on each side, then distorts its baseline so the
 * detection can be checked independently of an ideal zero baseline.
 *
 * The returned `y` is `base[i] + offset + (rise * i) / (n - 1)`:
 */
function generateTriplet({
  offset = 0,
  rise = 0,
}: {
  offset?: number;
  rise?: number;
}) {
  const xStart = from - BASELINE_PAD;
  const xEnd = to + BASELINE_PAD;
  // A coupling of 7.2 Hz splits the triplet in lines 7.2 / 400 ppm apart.
  const splitting = COUPLING / frequency;

  return generateSpectrum(
    [
      { x: DELTA - splitting, y: AMPLITUDE },
      { x: DELTA, y: 2 * AMPLITUDE },
      { x: DELTA + splitting, y: AMPLITUDE },
    ],
    {
      generator: {
        from: xStart,
        to: xEnd,
        nbPoints: NB_POINTS,
        shape: { kind: 'lorentzian' },
      },
      peakOptions: { width: LINE_WIDTH },
      baseline: (x) => offset + (rise * (x - xStart)) / (xEnd - xStart),
    },
  );
}
