import { ClipPathContainer } from '../1d-2d/components/ClipPathContainer.js';
import SpectrumInfoBlock from '../1d-2d/components/SpectrumInfoBlock.js';
import { ShareDataProvider } from '../context/ShareDataContext.js';

import DirectAxis2D from './DirectAxis2D.tsx';
import IndirectAxis2D from './IndirectAxis2D.tsx';
import { FidContainer } from './fid/FidContainer.js';
import { FTContainer } from './ft/FTContainer.js';
import { LinkedSignals } from './linked-signals/LinkedSignals.js';
import type { Spectrum1DTraces } from './useTracesSpectra.js';
import { SignalsGuideLines } from './zones/SignalsGuideLines.js';
import Zones from './zones/Zones.js';
import ZonesAssignmentsLabels from './zones/ZonesAssignmentsLabels.js';

interface Chart2DProps {
  spectra: Spectrum1DTraces;
}

export function SVGContent2D({ spectra }: Chart2DProps) {
  return (
    <g role="group" aria-label="2D data">
      <FTContainer spectra={spectra} />
      <FidContainer />
      <ClipPathContainer>
        <SignalsGuideLines />
        <ShareDataProvider>
          <Zones />
          <ZonesAssignmentsLabels />
        </ShareDataProvider>
        <LinkedSignals />
      </ClipPathContainer>

      <SpectrumInfoBlock />

      <g className="container" style={{ pointerEvents: 'none' }}>
        <DirectAxis2D />
        <IndirectAxis2D />
      </g>
    </g>
  );
}
