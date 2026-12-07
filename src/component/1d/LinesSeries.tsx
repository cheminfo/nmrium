import styled from '@emotion/styled';

import { get1DDataXY } from '../../data/data1d/Spectrum1D/get1DDataXY.js';
import { useBrushTracker } from '../EventsTrackers/BrushTracker.js';
import { useChartData } from '../context/ChartContext.js';
import { useScaleChecked } from '../context/ScaleContext.js';
import { useActiveSpectra } from '../hooks/useActiveSpectra.js';
import { useSetActiveSpectrumAction } from '../hooks/useSetActiveSpectrumAction.js';
import { useVerticalAlign } from '../hooks/useVerticalAlign.js';
import { useVisibleSpectra1D } from '../hooks/use_visible_spectra_1d.ts';

import Line from './Line.js';
import { SpectrumLabel } from './SpectrumLabel.tsx';
import { useInsetOptions } from './inset/InsetProvider.js';

const BOX_SIZE = 10;

const Rect = styled.rect`
  fill: transparent;

  :hover {
    fill: #ff6f0057;
  }
`;

function LinesSeries() {
  const activeSpectra = useActiveSpectra();
  const spectra = useVisibleSpectra1D();
  const { id: insetKey = 'primary' } = useInsetOptions() || {};

  return (
    <g role="list" aria-label="Spectra" className="spectra">
      {spectra.map((d, i) => (
        <g role="listitem" aria-label={`Spectrum (${d.info.name})`} key={d.id}>
          <SpectrumLabel index={i} spectrum={d} />
          <Line display={d.display} id={d.id} data={get1DDataXY(d)} index={i} />
          <HeadlightRectStackMode spectrumID={d.id} index={i} />
        </g>
      ))}
      {activeSpectra?.map((activeSpectrum) => (
        <use
          key={activeSpectrum.id}
          href={`#${activeSpectrum.id}-${insetKey}`}
        />
      ))}
    </g>
  );
}

interface HeadlightRectStackModeProps {
  spectrumID: string;
  index: number;
}

function HeadlightRectStackMode(props: HeadlightRectStackModeProps) {
  const { spectrumID, index } = props;
  const { step } = useBrushTracker();
  const {
    width,
    margin,
    height,
    toolOptions: { selectedTool },
  } = useChartData();
  const { shiftY, spectraBottomMargin } = useScaleChecked();
  const verticalAlign = useVerticalAlign();
  const innerWidth = width - margin.left - margin.right;
  const innerHeight = height - margin.bottom - spectraBottomMargin;
  const { setActiveSpectrum } = useSetActiveSpectrumAction();

  if (
    verticalAlign !== 'stack' ||
    selectedTool !== 'zoom' ||
    step === 'brushing'
  ) {
    return null;
  }

  return (
    <Rect
      y={innerHeight - shiftY * index - BOX_SIZE / 2}
      x={margin.left}
      width={`${innerWidth}px`}
      height={`${BOX_SIZE}px`}
      onClick={(event) => {
        setActiveSpectrum(event, spectrumID);
      }}
      data-no-export="true"
    />
  );
}

export default LinesSeries;
