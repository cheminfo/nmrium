import type { Signal1D } from '@zakodium/nmr-types';
import { FifoLogger } from 'fifo-logger';
import { xyIntegration } from 'ml-spectra-processing';
import * as nmrProcessing from 'nmr-processing';
import { expect, test, vi } from 'vitest';

import { initiateDatum1D } from '../../initiateDatum1D.js';
import { RANGE_PEAK_NOISE_FACTOR } from '../constants.js';
import { createRange } from '../createRange.js';
import detectSignals from '../detectSignals.js';
import { resizeRange } from '../resizeRange.js';

vi.mock(import('nmr-processing'), { spy: true });

const center = 64;
const nucleus = '1H';
const frequency = 400;
const addedWithoutSignals =
  'No signal could be detected above the manual noise cutoff. The range was added without signals.';
const resizedWithoutSignals =
  'No signal could be detected above the manual noise cutoff. Existing signals and assignments within the resized range were preserved.';
const fallbackWarning =
  'No signal could be detected inside the range: it may be too narrow or its signals too weak for the multiplet analysis. The point of maximum intensity is used as signal.';

function makeWindow({
  points,
  intensity,
  offset = 1000,
  noise = 1,
}: {
  points: number;
  intensity: (i: number) => number;
  offset?: number;
  noise?: number;
}) {
  const first = center - Math.floor((points - 1) / 2);
  const last = first + points - 1;
  const x = Float64Array.from({ length: 129 }, (_, i) => i / 1000);
  const y = Float64Array.from(x, (_, i) => {
    if (i >= first && i <= last) return offset + intensity(i - center);
    return offset + [-1, 0, 1, -1, 1][i % 5] * noise;
  });
  return {
    data: { x, y },
    options: { from: x[first], to: x[last], nucleus, frequency },
  };
}

function peak(i: number, height: number, radius = 6) {
  return (
    (height *
      (1 + Math.cos((Math.PI * Math.min(Math.abs(i), radius)) / radius))) /
    2
  );
}

function makeLogger() {
  const logger = new FifoLogger();
  return { logger, warnings: vi.spyOn(logger, 'warn') };
}

test.each([15, 41])(
  'uses 5 × global raw MAD on the %i-point route',
  (points) => {
    const { data: atCutoff, options } = makeWindow({
      points,
      intensity: (i) => peak(i, 5),
    });
    const { data: aboveCutoff } = makeWindow({
      points,
      intensity: (i) => peak(i, 7.5),
    });
    const before = { x: aboveCutoff.x.slice(), y: aboveCutoff.y.slice() };

    expect(detectSignals(atCutoff, options)).toStrictEqual([]);
    const [signal] = detectSignals(aboveCutoff, options);
    expect(signal?.peaks).toHaveLength(1);
    expect(signal?.peaks?.[0].x).toBeCloseTo(aboveCutoff.x[center], 4);
    expect(signal?.peaks?.[0].y).toBeCloseTo(1007.5, 0);
    expect(aboveCutoff).toStrictEqual(before);
  },
);

test.each([15, 41])(
  'keeps a fitted signal after a 3 MAD endpoint-line crossing on the %i-point route',
  (points) => {
    const endpoint = (points - 1) / 2;
    const intensity = (i: number) =>
      Math.abs(i) === endpoint ? 3 : peak(i, 7.5);
    const { data, options } = makeWindow({ points, intensity });
    const { data: translated } = makeWindow({
      points,
      intensity,
      offset: 2500,
    });
    const before = { x: data.x.slice(), y: data.y.slice() };

    const [signal] = detectSignals(data, options);
    const [shifted] = detectSignals(translated, options);

    expect(signal?.delta).toBeCloseTo(data.x[center], 3);
    expect(signal?.peaks).toHaveLength(1);
    expect(shifted?.peaks).toHaveLength(1);
    expect(signal?.peaks?.[0].y).toBeCloseTo(
      points === 15 ? 1007.5 : 1003.3931815990101,
      0,
    );
    expect(shifted?.peaks?.[0].y).toBeCloseTo(
      points === 15 ? (signal?.peaks?.[0].y ?? 0) + 1500 : 2498.976376961127,
      0,
    );
    expect(data).toStrictEqual(before);
  },
);

test.each([15, 41])(
  'still uses the line when the negative dip is less than 1 MAD (%i points)',
  (points) => {
    const { data, options } = makeWindow({
      points,
      intensity: (i) => (i === -6 ? 2.5 : 3 + peak(i, 4.5)),
      offset: 0,
    });

    expect(detectSignals(data, options)).toStrictEqual([]);
  },
);

test.each([15, 41])(
  'passes a zero cutoff to the picker on the %i-point route',
  (points) => {
    const endpoint = (points - 1) / 2;
    const intensity = (i: number) =>
      Math.abs(i) === endpoint ? 5 : 3 + peak(i, 1);
    const { data, options } = makeWindow({ points, intensity, noise: 0 });
    const { data: nonzeroNoise } = makeWindow({
      points,
      intensity,
      noise: 0.125,
    });
    expect(detectSignals(nonzeroNoise, options)[0]?.peaks).toHaveLength(1);

    const autoRanges = vi.mocked(nmrProcessing.xyAutoRangesPicking).mockClear();
    const autoPeaks = vi.mocked(nmrProcessing.xyAutoPeaksPicking).mockClear();
    detectSignals(data, options);

    if (points === 15) {
      expect(autoRanges).toHaveBeenCalledExactlyOnceWith(
        expect.anything(),
        expect.objectContaining({
          peakPicking: expect.objectContaining({ noiseLevel: 0 }),
        }),
      );
    } else {
      expect(autoPeaks).toHaveBeenCalledExactlyOnceWith(
        expect.anything(),
        expect.objectContaining({ noiseLevel: 0 }),
      );
    }
  },
);

test.each([
  { points: 16, separation: 3, radius: 2 },
  { points: 41, separation: 9, radius: 5 },
])(
  'retains the real picker relative cutoff on the $points-point route',
  ({ points, separation, radius }) => {
    const intensity = (strong: number) => (i: number) =>
      peak(i + separation, strong, radius) + peak(i - separation, 7.5, radius);
    const { data, options } = makeWindow({ points, intensity: intensity(15) });
    const { data: moreContrast } = makeWindow({
      points,
      intensity: intensity(200),
    });
    const peakPositions = (input: typeof data) =>
      detectSignals(input, options)
        .flatMap(
          (signal) =>
            signal.peaks?.map((peak) => Math.round(1000 * peak.x)) ?? [],
        )
        .toSorted((a, b) => a - b);

    expect(peakPositions(data)).toStrictEqual([
      center - separation,
      center + separation,
    ]);
    expect(peakPositions(moreContrast)).toStrictEqual([center - separation]);
  },
);

test('does not veto an endpoint line for roundoff on a large offset at zero MAD', () => {
  const { data, options } = makeWindow({
    points: 41,
    offset: 1e15,
    noise: 0,
    intensity: (i) => 2 + ((i + 20) * 2) / 40 - (i === 0 ? 0.125 : 0),
  });

  expect(detectSignals(data, options)).toStrictEqual([]);
});

test('vetoes an endpoint line even if every interior sample is below it', () => {
  const { data, options } = makeWindow({
    points: 15,
    offset: 0,
    intensity: (i) => (Math.abs(i) === 7 ? 12 : 0),
  });
  const { logger, warnings } = makeLogger();

  expect(detectSignals(data, { ...options, logger })).toMatchObject([
    { delta: options.from, peaks: [] },
  ]);
  expect(warnings.mock.calls).toStrictEqual([[fallbackWarning]]);
});

test.each([1, 2])('keeps %i-point route outputs finite', (points) => {
  const { data, options } = makeWindow({ points, intensity: (i) => 7.5 - i });
  const { data: below } = makeWindow({ points, intensity: (i) => 5 - i });

  expect(detectSignals(below, options)).toMatchObject([
    { delta: below.x[center] },
  ]);
  expect(detectSignals(data, options)).toMatchObject([
    { delta: data.x[center] },
  ]);
});

test('uses the fitted picker signal instead of the maximum-point fallback', () => {
  const { data, options } = makeWindow({
    points: 41,
    offset: 0,
    // Cross the endpoint line one sample in, but keep the maximum at the end.
    intensity: (i) => (i === -19 ? 1.3 : 12 * ((i + 20) / 40) ** 2),
  });
  const { logger, warnings } = makeLogger();

  const [signal] = detectSignals(data, { ...options, logger });
  expect(signal).toMatchObject({
    multiplicity: 's',
    kind: 'signal',
    js: [],
    diaIDs: [],
  });
  expect(signal?.delta).toBeCloseTo(0.0835, 4);
  expect(signal?.peaks).toHaveLength(1);
  expect(signal?.peaks?.[0].x).toBeCloseTo(data.x[center + 7], 6);
  expect(signal?.peaks?.[0].y).toBeCloseTo(5.4675, 4);
  expect(warnings).not.toHaveBeenCalled();
});

test('does not change the automatic range noise factor', () => {
  expect(RANGE_PEAK_NOISE_FACTOR).toBe(8);
});

function makeSpectrum(assignment?: Partial<Signal1D>) {
  const { data, options } = makeWindow({
    points: 41,
    intensity: (i) => peak(i, 4),
  });
  const previousRange = {
    id: 'old-range',
    from: options.from - 0.01,
    to: options.to + 0.01,
    signals: [{ id: 'old-signal', delta: data.x[center], ...assignment }],
  };
  const spectrum = initiateDatum1D({
    id: 'spectrum',
    data: { x: data.x, re: data.y },
    info: { nucleus, originFrequency: frequency, isFt: true },
    ranges: { values: assignment ? [previousRange] : [] },
  });
  return { spectrum, data, options };
}

test('creates a maximum-point placeholder for an above-cutoff 8-point range', () => {
  const { data, options } = makeWindow({
    points: 8,
    intensity: (i) => peak(i, 7.5),
    offset: 0,
  });
  const spectrum = initiateDatum1D({
    id: 'spectrum',
    data: { x: data.x, re: data.y },
    info: { nucleus, originFrequency: frequency, isFt: true },
  });
  const { logger, warnings } = makeLogger();
  const { from, to } = options;
  const delta = data.x[center];

  const picker = vi
    .mocked(nmrProcessing.xyAutoRangesPicking)
    .mockClear()
    .mockReturnValueOnce([]);

  const range = createRange(spectrum, { from, to, logger });
  expect(picker).toHaveBeenCalledTimes(1);
  expect(warnings.mock.calls).toStrictEqual([[fallbackWarning]]);
  expect(range).toMatchObject({
    from,
    to,
    signals: [
      {
        delta,
        multiplicity: '',
        kind: 'signal',
        js: [],
        diaIDs: [],
        peaks: [],
      },
    ],
  });
});

test('creates an empty below-cutoff range with a warning and the raw integral', () => {
  const { spectrum, options, data } = makeSpectrum();
  const { logger, warnings } = makeLogger();
  const { from, to } = options;
  const before = structuredClone(spectrum);

  expect(createRange(spectrum, { from, to, logger })).toMatchObject({
    from,
    to,
    absolute: xyIntegration(data, { from, to }),
    signals: [],
  });
  expect(warnings.mock.calls).toStrictEqual([[addedWithoutSignals]]);
  expect(spectrum).toStrictEqual(before);
});

test.each<{ assignment: Partial<Signal1D> }>([
  { assignment: {} },
  { assignment: { diaIDs: [], nbAtoms: 0 } },
  { assignment: { nbAtoms: -1 } },
  { assignment: { assignment: 'H1' } },
  { assignment: { diaIDs: ['atom-1'] } },
  { assignment: { nbAtoms: 2 } },
])(
  'preserves existing signals when a resize falls below cutoff ($assignment)',
  ({ assignment }) => {
    const { spectrum, options, data } = makeSpectrum(assignment);
    const { logger, warnings } = makeLogger();
    const { from, to } = options;
    const [range] = spectrum.ranges.values;
    const before = structuredClone(spectrum);

    expect(resizeRange(spectrum, { range, from, to, logger })).toMatchObject({
      id: range.id,
      from,
      to,
      originalFrom: from,
      originalTo: to,
      absolute: xyIntegration(data, { from, to }),
      signals: range.signals,
    });
    expect(warnings.mock.calls).toStrictEqual([[resizedWithoutSignals]]);
    expect(spectrum).toStrictEqual(before);
  },
);
