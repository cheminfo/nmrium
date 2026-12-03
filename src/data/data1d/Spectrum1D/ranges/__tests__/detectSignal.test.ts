import { rangesToXY } from 'nmr-processing';
import { expect, test } from 'vitest';

import detectSignals from '../detectSignals.js';

const from = 0.98;
const to = 1.02;
const frequency = 400;
const BASELINE_PAD = 0.1;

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
  sign?: number;
}) {
  const { x, y } = rangesToXY(
    [
      {
        from,
        to,
        signals: [
          {
            delta: 1,
            multiplicity: 't',
            js: [{ coupling: 7.2, multiplicity: 't' }],
          },
        ],
      },
    ],
    {
      from: from - BASELINE_PAD,
      to: to + BASELINE_PAD,
      nbPoints: 2048,
      frequency,
    },
  );
  for (let i = 0; i < y.length; i++) {
    y[i] = y[i] + offset + (rise * i) / (y.length - 1);
  }
  return { x, y };
}
