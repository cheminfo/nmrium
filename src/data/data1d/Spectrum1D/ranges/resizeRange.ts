import type { Range, Signal1D } from '@zakodium/nmr-types';
import type { Spectrum1D } from '@zakodium/nmrium-core';
import type { Logger } from 'cheminfo-types';
import { xyIntegration } from 'ml-spectra-processing';
import { mapRanges } from 'nmr-processing';

import { isAssigned } from '../isRangeAssigned.js';

import detectSignals, { BELOW_MANUAL_CUTOFF_WARNING } from './detectSignals.js';

export function resizeRange(
  spectrum: Spectrum1D,
  options: { range: Range; from: number; to: number; logger?: Logger },
) {
  const { range, from, to, logger } = options;
  const { x, re: y } = spectrum.data;
  const { originFrequency: frequency, nucleus } = spectrum.info;

  const absolute = xyIntegration({ x, y }, { from, to });

  const signals = detectSignals(
    { x, y },
    {
      from,
      to,
      nucleus,
      frequency,
      logger,
    },
  ) as Signal1D[];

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

  if (newRange && signals.length === 0 && newRange.signals.length === 0) {
    const hadAssignments = range.signals.some(
      (signal) => signal.assignment || isAssigned(signal),
    );
    const warning = `${BELOW_MANUAL_CUTOFF_WARNING} The range was resized without signals.`;
    logger?.warn(
      hadAssignments
        ? `${warning} Existing signal assignments were removed.`
        : warning,
    );
  }

  return newRange;
}
