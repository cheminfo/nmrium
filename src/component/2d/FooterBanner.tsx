import type { Spectrum1D } from '@zakodium/nmrium-core';
import {
  isSpectrum2D,
  isSpectrum2DFidData,
  isSpectrum2DFt,
} from '@zakodium/nmrium-core';
import { xFindClosestIndex } from 'ml-spectra-processing';
import { MF } from 'react-mf';

import { useBrushTracker } from '../EventsTrackers/BrushTracker.js';
import { useMouseTracker } from '../EventsTrackers/MouseTracker.js';
import { useChartData } from '../context/ChartContext.js';
import { FooterContainer, InfoItem } from '../elements/Footer.js';
import { useActiveSpectrum } from '../hooks/useActiveSpectrum.js';
import { useFormatNumberByNucleus } from '../hooks/useFormatNumberByNucleus.js';
import { options } from '../toolbar/ToolTypes.js';

import type { Spectrum1DTraces } from './useTracesSpectra.js';
import type { Get2DDimensionLayoutReturn } from './utilities/DimensionLayout.js';
import { getLayoutID } from './utilities/DimensionLayout.js';
import { useScale2DX, useScale2DY } from './utilities/scale.js';

interface FooterBannerProps {
  layout: Get2DDimensionLayoutReturn;
  data1D: Spectrum1DTraces;
}

export default function FooterBanner(props: FooterBannerProps) {
  const { layout, data1D } = props;
  const position = useMouseTracker();
  const { startX, endX, startY, endY, step, mouseButton } = useBrushTracker();
  const {
    margin,
    width,
    height,
    view: {
      spectra: { activeTab },
    },
    data: spectra,
    toolOptions: { selectedTool },
  } = useChartData();

  const activeSpectrum = useActiveSpectrum();
  const trackID =
    position &&
    getLayoutID(layout, {
      startX: position.x,
      startY: position.y,
    });

  const nuclei = activeTab.split(',');
  const [formatF2, formatF1] = useFormatNumberByNucleus(nuclei);
  const scaleF2 = useScale2DX();
  const scaleF1 = useScale2DY();

  // The traces are not displayed for FIDs, and are covered by the slices when slicing.
  const hasVisibleTraces =
    selectedTool !== options.slicing.id &&
    activeSpectrum !== null &&
    isSpectrum2DFt(spectra[activeSpectrum.index]);

  const topTrace = hasVisibleTraces && trackID === 'TOP' ? data1D.x : null;
  const leftTrace = hasVisibleTraces && trackID === 'LEFT' ? data1D.y : null;

  // There is nothing to measure in the corner or in a margin without a trace.
  const hasData = trackID === 'MAIN' || topTrace || leftTrace;

  if (
    !activeSpectrum ||
    !position ||
    !hasData ||
    position.y < 10 ||
    position.x < 10 ||
    position.x > width - margin.right ||
    position.y > height - margin.bottom
  ) {
    return <FooterContainer />;
  }

  const f2 = scaleF2.invert(position.x);
  const f1 = scaleF1.invert(position.y);

  const getIntensity = () => {
    if (topTrace) return formatF2(getTraceIntensity(topTrace, f2));
    if (leftTrace) return formatF1(getTraceIntensity(leftTrace, f1));

    const spectrum = spectra[activeSpectrum.index];
    if (!isSpectrum2D(spectrum)) return 0;

    const { data } = spectrum;
    const { maxX, maxY, minX, minY, z } = isSpectrum2DFidData(data)
      ? data.re
      : data.rr;

    const xStep = (maxX - minX) / (z[0].length - 1);
    const yStep = (maxY - minY) / (z.length - 1);

    const xIndex = Math.floor((f2 - minX) / xStep);
    if (xIndex < 0 || xIndex >= z[0].length) return 0;

    const yIndex = Math.floor((f1 - minY) / yStep);
    if (yIndex < 0 || yIndex >= z.length) return 0;

    return z[yIndex][xIndex];
  };

  const getBrushInfo = () => {
    if (topTrace) {
      return getTraceBrushInfo(
        topTrace,
        scaleF2.invert(startX),
        scaleF2.invert(endX),
      );
    }
    if (leftTrace) {
      return getTraceBrushInfo(
        leftTrace,
        scaleF1.invert(startY),
        scaleF1.invert(endY),
      );
    }
    return { delta: 0, ratio: 0 };
  };

  const isBrushing = step === 'brushing' && mouseButton === 'main';
  const brushInfo = isBrushing ? getBrushInfo() : null;

  return (
    <FooterContainer>
      {!leftTrace && (
        <InfoItem>
          <InfoItem.Label>
            F2 ( <MF mf={nuclei[0]} /> ) :
          </InfoItem.Label>
          <InfoItem.Value>{formatF2(f2)}</InfoItem.Value>
          <InfoItem.Unit>ppm</InfoItem.Unit>
        </InfoItem>
      )}
      {!topTrace && (
        <InfoItem>
          <InfoItem.Label>
            F1 ( <MF mf={nuclei[1]} /> ) :
          </InfoItem.Label>
          <InfoItem.Value>{formatF1(f1)}</InfoItem.Value>
          <InfoItem.Unit>ppm</InfoItem.Unit>
        </InfoItem>
      )}
      <InfoItem autoHide>
        <InfoItem.Label>Intensity :</InfoItem.Label>
        <InfoItem.Value>{getIntensity()}</InfoItem.Value>
      </InfoItem>
      {brushInfo && (
        <>
          <InfoItem autoHide>
            <InfoItem.Label> Δppm :</InfoItem.Label>
            <InfoItem.Value>{brushInfo.delta}</InfoItem.Value>
          </InfoItem>
          <InfoItem autoHide>
            <InfoItem.Label> ratio :</InfoItem.Label>
            <InfoItem.Value>{brushInfo.ratio}%</InfoItem.Value>
          </InfoItem>
        </>
      )}
    </FooterContainer>
  );
}

/**
 * Get the intensity of a trace at a chemical shift.
 * The traces always display the real part of the spectrum.
 * @param trace - The 1D spectrum displayed as a trace.
 * @param shift - The chemical shift in ppm.
 */
function getTraceIntensity(trace: Spectrum1D, shift: number) {
  const { x, re } = trace.data;
  return re[xFindClosestIndex(x, shift)];
}

function getTraceBrushInfo(trace: Spectrum1D, start: number, end: number) {
  const startIntensity = getTraceIntensity(trace, start);
  const endIntensity = getTraceIntensity(trace, end) || Number.MIN_VALUE;
  return {
    delta: (start - end).toPrecision(6),
    ratio: ((startIntensity / endIntensity) * 100).toFixed(2),
  };
}
