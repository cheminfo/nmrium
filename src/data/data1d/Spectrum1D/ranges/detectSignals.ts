import type { DataXY, Logger } from 'cheminfo-types';
import {
  xAbsoluteMedian,
  xGetFromToIndex,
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
  const fromIndex = 0;
  const toIndex = detectionData.x.length - 1;
  const noiseLevel = xAbsoluteMedian(data.y) * RANGE_PEAK_NOISE_FACTOR;
  const maxPoint = xyMaxYPoint(detectionData, { fromIndex, toIndex });

  if (maxPoint.y <= noiseLevel) return [];

  const signals =
    toIndex <= 16 || toIndex >= MAX_LENGTH
      ? detectSignalsByAutoRangesPicking(detectionData, {
          from: detectionData.x[fromIndex],
          to: detectionData.x[toIndex],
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
  if (
    !(lastX > firstX) ||
    !Number.isFinite(firstY) ||
    !Number.isFinite(lastY)
  ) {
    return undefined;
  }
  const endpointLineAt = (x: number) =>
    firstY + ((x - firstX) / (lastX - firstX)) * (lastY - firstY);
  const x = data.x.subarray(fromIndex, toIndex + 1);
  const y = data.y
    .subarray(fromIndex, toIndex + 1)
    .map((value, i) => value - endpointLineAt(x[i]));

  const baselineAt = (x: number) => endpointLineAt(x);
  return { data: { x, y }, baselineAt };
}

interface DetectSignalsByAutoRangesPickingOptions {
  from: number;
  to: number;
  frequency: number;
  nucleus: string;
  noiseLevel: number;
  logger?: Logger;
}

function detectSignalsByAutoRangesPicking(
  data: DataXY<Float64Array>,
  options: DetectSignalsByAutoRangesPickingOptions,
) {
  const { from, to, frequency, nucleus, noiseLevel, logger } = options;
  const frequencyCluster = (to - from) * frequency;
  const ranges = xyAutoRangesPicking(data, {
    logger,
    peakPicking: {
      sgOptions: {
        windowSize: 7,
        polynomial: 3,
      },
      to,
      from,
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
  return ranges
    .flatMap((r) => r.signals || [])
    .map((s) => ({ multiplicity: '', js: [], ...s }));
}
