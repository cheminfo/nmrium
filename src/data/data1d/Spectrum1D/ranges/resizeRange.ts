import type { Range, Signal1D } from '@zakodium/nmr-types';
import type { Spectrum1D } from '@zakodium/nmrium-core';
import type { Logger } from 'cheminfo-types';
import { xyIntegration } from 'ml-spectra-processing';
import { mapRanges } from 'nmr-processing';

import detectSignals, { BELOW_MANUAL_CUTOFF_WARNING } from './detectSignals.js';

export function resizeRange(
  spectrum: Spectrum1D,
  options: { range: Range; from: number; to: number; logger?: Logger },
) {
  const { range, from, to, logger } = options;
  const { x, re: y } = spectrum.data;
  const { originFrequency: frequency, nucleus } = spectrum.info;

  const absolute = xyIntegration({ x, y }, { from, to });

  const detectedSignals = detectSignals(
    { x, y },
    {
      from,
      to,
      nucleus,
      frequency,
      logger,
    },
  ) as Signal1D[];
  const lower = Math.min(from, to);
  const upper = Math.max(from, to);
  const retainedSignals = range.signals.filter(
    (signal) => signal.delta >= lower && signal.delta <= upper,
  );
  const signals =
    detectedSignals.length > 0 ? detectedSignals : retainedSignals;

  const [newRange] = mapRanges(
    [
      {
        ...range,
        originalFrom: from,
        originalTo: to,
        from,
        to,
        absolute,
        signals,
      },
    ],
    spectrum,
  );

  if (newRange && detectedSignals.length === 0) {
    logger?.warn(
      `${BELOW_MANUAL_CUTOFF_WARNING} Existing signals and assignments within the resized range were preserved.`,
    );
  }

  return newRange;
}
