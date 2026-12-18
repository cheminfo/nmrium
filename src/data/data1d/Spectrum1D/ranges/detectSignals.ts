import type { DataXY, Logger } from 'cheminfo-types';
import {
  xGetFromToIndex,
  xMedianAbsoluteDeviation,
  xyMaxYPoint,
} from 'ml-spectra-processing';
import { xyAutoRangesPicking } from 'nmr-processing';

import { detectSignalsByMultipletAnalysis } from './detectSignalsByMultipletAnalysis.js';
import { RANGE_PEAK_PICKING_DEFAULTS } from './rangePeakPickingOptions.js';

const MAX_LENGTH = 4092;
const MANUAL_NOISE_FACTOR = 5;

export const BELOW_MANUAL_CUTOFF_WARNING =
  'No signal could be detected above the manual noise cutoff.';

interface DetectSignalsOptions {
  from: number;
  to: number;
  logger?: Logger;
  nucleus: string;
  frequency: number;
}

export default function detectSignals(
  data: DataXY<Float64Array>,
  options: DetectSignalsOptions,
) {
  const { from, to, frequency, nucleus, logger } = options;
  const indices = xGetFromToIndex(data.x, { from, to });
  const rawNoise = xMedianAbsoluteDeviation(data.y);
  const { data: detectionData, baselineAt } = correctRangeBaseline(
    data,
    indices,
    rawNoise,
  );
  // Pass zero unchanged: the upstream picker still treats it as unspecified.
  const noiseLevel = rawNoise.mad * MANUAL_NOISE_FACTOR;

  const maxPoint = xyMaxYPoint(detectionData);

  if (maxPoint.y <= noiseLevel) return [];

  const size = detectionData.x.length;
  const signals =
    size <= 16 || size >= MAX_LENGTH
      ? detectSignalsByAutoRangesPicking(detectionData, {
          frequency,
          nucleus,
          noiseLevel,
          logger,
        })
      : detectSignalsByMultipletAnalysis(detectionData, {
          frequency,
          noiseLevel,
        });

  if (signals.length > 0) {
    for (const signal of signals) {
      for (const peak of signal.peaks || []) {
        peak.y += baselineAt(peak.x);
      }
    }
    return signals;
  }

  logger?.warn(
    'No signal could be detected inside the range: it may be too narrow or its signals too weak for the multiplet analysis. The point of maximum intensity is used as signal.',
  );

  return [
    {
      delta: maxPoint.x,
      multiplicity: '',
      kind: 'signal' as const,
      js: [],
      diaIDs: [],
      peaks: [],
    },
  ];
}

function correctRangeBaseline(
  data: DataXY<Float64Array>,
  { fromIndex, toIndex }: { fromIndex: number; toIndex: number },
  { mad, median }: { mad: number; median: number },
) {
  const x = data.x.subarray(fromIndex, toIndex + 1);
  const rawY = data.y.subarray(fromIndex, toIndex + 1);
  const correctWithMedian = () => ({
    data: { x, y: rawY.map((y) => y - median) },
    baselineAt: () => median,
  });

  const firstX = x[0];
  const lastX = data.x[toIndex];
  if (x.length <= 2 || firstX === lastX) return correctWithMedian();

  const firstY = rawY[0];
  const lastY = data.y[toIndex];
  const endpointLineAt = (x: number) => {
    if (x === lastX) return lastY;
    return firstY + ((x - firstX) / (lastX - firstX)) * (lastY - firstY);
  };

  // One raw MAD tolerates noise-sized dips, independently of the peak cutoff.
  const roundoff =
    4 * Number.EPSILON * Math.max(Math.abs(firstY), Math.abs(lastY));
  const tolerance = Math.max(mad, roundoff);
  const y = rawY.map((value, i) => value - endpointLineAt(x[i]));
  if (y.some((residual) => residual < -tolerance)) return correctWithMedian();

  return { data: { x, y }, baselineAt: endpointLineAt };
}

interface DetectSignalsByAutoRangesPickingOptions {
  frequency: number;
  nucleus: string;
  noiseLevel: number;
  logger?: Logger;
}

function detectSignalsByAutoRangesPicking(
  data: DataXY<Float64Array>,
  options: DetectSignalsByAutoRangesPickingOptions,
) {
  const { frequency, nucleus, noiseLevel, logger } = options;
  const frequencyCluster =
    Math.abs(data.x[0] - (data.x.at(-1) ?? 0)) * frequency;
  const ranges = xyAutoRangesPicking(data, {
    logger,
    peakPicking: {
      ...RANGE_PEAK_PICKING_DEFAULTS,
      minMaxRatio: 0.1,
      maxAbsoluteRatio: 0.1,
      frequency,
      noiseLevel,
    },
    ranges: {
      symRatio: 2.5,
      frequency,
      nucleus,
      compile: true,
      frequencyCluster,
      keepPeaks: true,
      clean: 0.5,
    },
  });
  const signals = [];
  for (const range of ranges) {
    for (const signal of range.signals || []) {
      signals.push({ multiplicity: '', js: [], ...signal });
    }
  }
  return signals;
}
