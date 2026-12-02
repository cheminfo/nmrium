import type { DataXY, Logger } from 'cheminfo-types';
import {
  xAbsoluteMedian,
  xGetFromToIndex,
  xMinMaxValues,
  xyMaxYPoint,
} from 'ml-spectra-processing';
import { xyAutoRangesPicking } from 'nmr-processing';

import { RANGE_PEAK_NOISE_FACTOR } from './constants.js';
import { detectSignalsByMultipletAnalysis } from './detectSignalsByMultipletAnalysis.js';

const MAX_LENGTH = 4092;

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
  const corrected = correctRangeBaseline(data, indices);
  if (!corrected) return [];

  const { data: detectionData, baselineAt } = corrected;
  const fromIndex = indices.fromIndex;
  const toIndex = indices.toIndex;
  const noiseLevel = xAbsoluteMedian(data.y) * RANGE_PEAK_NOISE_FACTOR;

  const maxPoint = xyMaxYPoint(detectionData);

  if (maxPoint.y <= noiseLevel) return [];

  const signals =
    toIndex <= 16 || toIndex >= MAX_LENGTH
      ? detectSignalsByAutoRangesPicking(detectionData, {
          frequency,
          nucleus,
          noiseLevel,
          logger,
        })
      : detectSignalsByMultipletAnalysis(detectionData, {
          fromIndex,
          toIndex,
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
) {
  const firstX = data.x[fromIndex];
  const lastX = data.x[toIndex];
  const firstY = data.y[fromIndex];
  const lastY = data.y[toIndex];

  const endpointLineAt = (x: number) =>
    firstY + ((x - firstX) / (lastX - firstX)) * (lastY - firstY);
  const x = data.x.subarray(fromIndex, toIndex + 1);
  const rawY = data.y.subarray(fromIndex, toIndex + 1);

  if (hasPointsOnBothSidesOfLine(rawY, x, endpointLineAt)) {
    return { data: { x, y: rawY }, baselineAt: () => 0 };
  }

  const y = rawY.map((value, i) => value - endpointLineAt(x[i]));

  return { data: { x, y }, baselineAt: endpointLineAt };
}

/**
 * Returns true only when the range holds points on both sides of the line.
 */
function hasPointsOnBothSidesOfLine(
  y: Float64Array,
  x: Float64Array,
  lineAt: (x: number) => number,
) {
  const tolerance = getYRange(y) * 1e-9;
  let above = false;
  let below = false;
  for (let i = 0; i < y.length; i++) {
    const residual = y[i] - lineAt(x[i]);
    if (residual > tolerance) {
      above = true;
    } else if (residual < -tolerance) {
      below = true;
    }
    if (above && below) return true;
  }
  return false;
}

function getYRange(y: Float64Array) {
  const { min, max } = xMinMaxValues(y);
  return max - min;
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
      sgOptions: {
        windowSize: 7,
        polynomial: 3,
      },
      frequency,
      noiseLevel,
      broadRatio: 0.0025,
      smoothY: true,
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
