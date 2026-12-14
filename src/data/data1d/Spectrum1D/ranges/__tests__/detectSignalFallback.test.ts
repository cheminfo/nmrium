import { FifoLogger } from 'fifo-logger';
import { mapRanges } from 'nmr-processing';
import { expect, test, vi } from 'vitest';

import { initiateDatum1D } from '../../initiateDatum1D.js';
import { createRange } from '../createRange.js';
import { resizeRange } from '../resizeRange.js';

vi.mock(import('nmr-processing'), async (importOriginal) => {
  const original = await importOriginal();
  return { ...original, mapRanges: vi.fn(original.mapRanges) };
});

function setup() {
  const x = Float64Array.from({ length: 21 }, (_, i) => i / 1000);
  const spectrum = initiateDatum1D({
    id: 'spectrum',
    info: { nucleus: '1H', originFrequency: 400, isFt: true },
    data: { x, re: x.map(() => 1) },
    ranges: {
      values: [
        {
          id: 'old-range',
          from: x[0],
          to: x[20],
          signals: [{ id: 'old-signal', delta: x[10], nbAtoms: 2 }],
        },
      ],
    },
  });
  const logger = new FifoLogger();
  const warn = vi.spyOn(logger, 'warn');
  return { spectrum, options: { from: x[2], to: x[18], logger }, warn };
}

test('does not report an addition when mapping returns no created range', () => {
  const { spectrum, options, warn } = setup();
  const before = structuredClone(spectrum);
  vi.mocked(mapRanges).mockReturnValueOnce([]);

  expect(createRange(spectrum, options)).toBeUndefined();
  expect(warn.mock.calls).toStrictEqual([]);
  expect(spectrum).toStrictEqual(before);
});

test('does not report assignment loss when mapping returns no resized range', () => {
  const { spectrum, options, warn } = setup();
  const [range] = spectrum.ranges.values;
  const before = structuredClone(spectrum);
  vi.mocked(mapRanges).mockReturnValueOnce([]);

  expect(resizeRange(spectrum, { ...options, range })).toBeUndefined();
  expect(warn.mock.calls).toStrictEqual([]);
  expect(spectrum).toStrictEqual(before);
});
