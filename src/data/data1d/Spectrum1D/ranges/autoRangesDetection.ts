import type { Range } from '@zakodium/nmr-types';
import type { Spectrum1D } from '@zakodium/nmrium-core';
import type { OptionsXYAutoRangesPicking } from 'nmr-processing';
import { xyAutoRangesPicking } from 'nmr-processing';

import { isProton } from '../../../utilities/isProton.js';
import { RANGE_PEAK_PICKING_DEFAULTS } from './rangePeakPickingOptions.js';

export interface AutoRangesDetectionOptions {
  windowFromIndex?: number;
  windowToIndex?: number;
  peakPicking?: Omit<OptionsXYAutoRangesPicking['peakPicking'], 'frequency'>;
  rangePicking?: OptionsXYAutoRangesPicking['ranges'];
}

export function autoRangesDetection(
  spectrum: Spectrum1D,
  options: AutoRangesDetectionOptions = {},
): Range[] {
  // we calculate the noise but this could be improved

  let { re, x } = spectrum.data;

  const { originFrequency, nucleus, solvent } = spectrum.info;

  const { windowFromIndex, windowToIndex, peakPicking, rangePicking } = options;

  const peakPickingOptions: OptionsXYAutoRangesPicking['peakPicking'] = {
    ...RANGE_PEAK_PICKING_DEFAULTS,
    ...peakPicking,
    frequency: originFrequency,
    maxAbsoluteRatio:
      peakPicking?.maxAbsoluteRatio ??
      peakPicking?.minMaxRatio ??
      RANGE_PEAK_PICKING_DEFAULTS.maxAbsoluteRatio,
  };

  const isProtonic = isProton(nucleus);
  const rangesOptions = {
    nucleus,
    clean: 0.5,
    keepPeaks: true,
    compile: isProtonic,
    frequency: originFrequency,
    joinOverlapRanges: isProtonic,
    frequencyCluster: isProtonic ? 13 : 0,
    ...rangePicking,
  };

  if (windowFromIndex !== undefined && windowToIndex !== undefined) {
    x = x.slice(windowFromIndex, windowToIndex);
    re = re.slice(windowFromIndex, windowToIndex);
  }

  const ranges = xyAutoRangesPicking(
    { x, y: re },
    {
      impurities: nucleus === '13C' ? { solvent } : undefined,
      peakPicking: peakPickingOptions,
      ranges: rangesOptions,
    },
  );
  return ranges as Range[];
}
