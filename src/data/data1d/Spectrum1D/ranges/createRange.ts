import type { Range, Signal1D } from '@zakodium/nmr-types';
import type { Spectrum1D } from '@zakodium/nmrium-core';
import type { Logger } from 'cheminfo-types';
import { xyIntegration } from 'ml-spectra-processing';
import { mapRanges } from 'nmr-processing';

import detectSignals, { BELOW_MANUAL_CUTOFF_WARNING } from './detectSignals.js';

export function cutRange(spectrum: Spectrum1D, x: number) {
  const cutRanges: Record<string, Range[]> = {};

  for (const range of spectrum?.ranges?.values || []) {
    const { to, from, id } = range;
    if (x > from && x < to) {
      const leftRange = createRange(spectrum, { from, to: x });
      const rightRange = createRange(spectrum, {
        from: x,
        to,
      });
      cutRanges[id] = [];
      if (leftRange) {
        cutRanges[id].push(leftRange);
      }
      if (rightRange) {
        cutRanges[id].push(rightRange);
      }
    }
  }
  return cutRanges;
}

export function createRange(
  spectrum: Spectrum1D,
  options: Pick<Range, 'from' | 'to'> & { logger?: Logger },
) {
  const { from, to, logger } = options;
  const { x, re: y } = spectrum.data;
  const { nucleus, originFrequency: frequency } = spectrum.info;

  const absolute = xyIntegration({ x, y }, { from, to });

  const signals = detectSignals(
    { x, y },
    { logger, from, to, nucleus, frequency },
  );

  const range = {
    from,
    to,
    absolute,
    signals: signals as Signal1D[],
  } as Range;

  try {
    const [newRange] = mapRanges([range], spectrum);
    if (newRange && signals.length === 0 && newRange.signals.length === 0) {
      logger?.warn(
        `${BELOW_MANUAL_CUTOFF_WARNING} The range was added without signals.`,
      );
    }
    return newRange;
  } catch (error) {
    reportError(error);
    logger?.error('Could not calculate the multiplicity');
    return undefined;
  }
}
