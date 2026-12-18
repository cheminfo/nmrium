import type {
  OptionsXYAutoPeaksPicking,
  OptionsXYAutoRangesPicking,
} from 'nmr-processing';

type PeakPickingOptions = Omit<
  OptionsXYAutoRangesPicking['peakPicking'],
  'frequency'
>;

export const RANGE_PEAK_PICKING_DEFAULTS: PeakPickingOptions = {
  minMaxRatio: 1,
  maxAbsoluteRatio: 1,
  shape: { kind: 'lorentzian' },
  realTopDetection: true,
  maxCriteria: true,
  smoothY: true,
  sensitivity: 100,
  broadWidth: 0.25,
  broadRatio: 0.0025,
  thresholdFactor: 5,
  sgOptions: { windowSize: 7, polynomial: 3 },
};

export const MANUAL_RANGE_PEAK_PICKING_OPTIONS = {
  minMaxRatio: 0.1,
  maxAbsoluteRatio: 0.1,
  broadWidth: 0.25,
  broadRatio: 0.0025,
  smoothY: true,
} satisfies Pick<
  OptionsXYAutoPeaksPicking,
  'minMaxRatio' | 'maxAbsoluteRatio' | 'broadWidth' | 'broadRatio' | 'smoothY'
>;
