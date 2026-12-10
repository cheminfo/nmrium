import { isSpectrum1D } from '@zakodium/nmrium-core';
import type { MouseEvent, PropsWithChildren } from 'react';
import { useCallback, useRef, useState } from 'react';
import { useOnOff } from 'react-science/ui';

import { createRange } from '../../data/data1d/Spectrum1D/index.js';
import { cutRange } from '../../data/data1d/Spectrum1D/ranges/createRange.js';
import {
  BrushTracker,
  detectBrushing,
} from '../EventsTrackers/BrushTracker.js';
import type {
  BaseDetectBrushingOptions,
  BrushTrackerData,
  OnBrush,
  OnClick,
  OnZoom,
} from '../EventsTrackers/brush_tracker.types.ts';
import { useChartData } from '../context/ChartContext.js';
import { useDispatch } from '../context/DispatchContext.js';
import { useFilterSyncOptions } from '../context/FilterSyncOptionsContext.tsx';
import {
  getModifiersKey,
  useMapKeyModifiers,
} from '../context/KeyModifierContext.js';
import { useLogger } from '../context/LoggerContext.js';
import { usePreferences } from '../context/PreferencesContext.js';
import { useScaleChecked } from '../context/ScaleContext.js';
import { usePanelPreferences } from '../hooks/usePanelPreferences.js';
import useSpectrum from '../hooks/useSpectrum.js';
import useTempSpectrum from '../hooks/useTempSpectrum.js';
import { useVerticalAlign } from '../hooks/useVerticalAlign.js';
import MultipletAnalysisModal from '../modal/MultipletAnalysisModal.js';
import { sortRange } from '../reducer/helper/getRange.js';
import type { Tool } from '../toolbar/ToolTypes.js';
import { options } from '../toolbar/ToolTypes.js';
import Events from '../utility/Events.js';

import { useInsetOptions } from './inset/InsetProvider.js';

const clickDebounceTools = new Set([options.phaseCorrection.id]);

const brushDetectionOptions: BaseDetectBrushingOptions = {
  thresholdFormat: 'fixed',
  thresholdAxis: 'y',
  thresholdSize: 50,
};
function usePixelToPPMConverter() {
  const { scaleX, scaleY } = useScaleChecked();

  return useCallback(
    (
      brushData: Pick<BrushTrackerData, 'startX' | 'endX' | 'startY' | 'endY'>,
    ) => {
      const startX = scaleX().invert(brushData.startX);
      const endX = scaleX().invert(brushData.endX);
      const startY = scaleY().invert(brushData.startY);
      const endY = scaleY().invert(brushData.endY);
      return {
        startX,
        endX,
        startY,
        endY,
      };
    },
    [scaleX, scaleY],
  );
}

export function BrushTracker1D({ children }: Required<PropsWithChildren>) {
  const state = useChartData();

  const {
    toolOptions: { selectedTool },
    view,
    width,
    height,
  } = state;
  const activeTab = view.spectra.activeTab;
  const isClickDebounced = clickDebounceTools.has(selectedTool);
  const brushStartRef = useRef<number | null>(null);
  const spectrum = useSpectrum();
  const tempSpectrum = useTempSpectrum();
  const align = useVerticalAlign();
  const dispatch = useDispatch();
  const { dispatch: dispatchPreferences, current: currentPreferences } =
    usePreferences();

  const { showBoxPlot, showStocsy } = usePanelPreferences(
    'matrixGeneration',
    activeTab,
  );
  const { defaultPeakShape } = usePanelPreferences('peaks', activeTab);

  const { logger } = useLogger();
  const scaleState = useScaleChecked();
  const convertToPPM = usePixelToPPMConverter();

  const isPrimaryKeyActivated = useMapKeyModifiers();

  const inset = useInsetOptions();
  const { updateFilterOptions } =
    useFilterSyncOptions<Partial<{ anchors: number[] }>>();

  const [isOpenAnalysisModal, openAnalysisModal, closeAnalysisModal] =
    useOnOff(false);

  const [brushData, setBrushData] = useState<BrushTrackerData | null>(null);

  function handleBrush(brushData: BrushTrackerData) {
    const { mouseButton } = brushData;

    if (mouseButton !== 'secondary') return;

    const brushDataInPPM = convertToPPM(brushData);

    if (!brushStartRef.current) {
      brushStartRef.current = brushDataInPPM.startX;
    }

    const shiftX = brushDataInPPM.endX - brushStartRef.current;

    dispatch({ type: 'MOVE', payload: { shiftX, shiftY: 0 } });
  }
  function handleInsetBrush(brushData: BrushTrackerData) {
    const { mouseButton } = brushData;

    if (mouseButton !== 'secondary') return;

    const brushDataInPPM = convertToPPM(brushData);

    if (!brushStartRef.current) {
      brushStartRef.current = brushDataInPPM.startX;
    }

    if (!inset) return;

    const shiftX = brushDataInPPM.endX - brushStartRef.current;

    dispatch({
      type: 'MOVE_INSET',
      payload: { insetKey: inset.id, shiftX, shiftY: 0 },
    });
  }

  const handleBrushEnd = useCallback<OnBrush>(
    (brushData: BrushTrackerData) => {
      //reset the brush start
      brushStartRef.current = null;
      setBrushData(brushData);
      const brushDataInPPM = convertToPPM(brushData);
      const selectRange = sortRange(brushDataInPPM.startX, brushDataInPPM.endX);
      const modifiers = getModifiersKey(brushData);
      const isAltOnly = modifiers === 'shift[false]_ctrl[false]_alt[true]';
      const isPrimary = isPrimaryKeyActivated(brushData);

      if (brushData.mouseButton !== 'main') return;

      const propagateEvent = () => {
        Events.emit('brushEnd', {
          ...brushData,
          range: selectRange,
        });
      };

      let shouldExecuteDefaultAction = false;

      if (isAltOnly) {
        switch (selectedTool) {
          case options.rangePicking.id: {
            openAnalysisModal();
            break;
          }
          default:
            shouldExecuteDefaultAction = true;
            break;
        }
      } else if (isPrimary) {
        switch (selectedTool) {
          case options.integral.id:
            dispatch({
              type: 'ADD_INTEGRAL',
              payload: brushData,
            });
            break;
          case options.rangePicking.id: {
            if (!isSpectrum1D(spectrum)) break;

            const [from, to] = selectRange;
            const range = createRange(spectrum, {
              from,
              to,
              logger,
            });

            if (!range) break;

            dispatch({
              type: 'ADD_RANGE',
              payload: { range },
            });

            break;
          }
          case options.multipleSpectraAnalysis.id: {
            dispatchPreferences({
              type: 'ANALYZE_SPECTRA',
              payload: {
                start: brushDataInPPM.startX,
                end: brushDataInPPM.endX,
                nucleus: activeTab,
              },
            });
            break;
          }
          case options.peakPicking.id: {
            const { startX, endX } = brushData;
            dispatch({
              type: 'ADD_PEAKS',
              payload: { startX, endX, defaultPeakShape },
            });
            break;
          }
          case options.databaseRangesSelection.id:
            propagateEvent();
            break;
          case options.exclusionZones.id:
            dispatch({
              type: 'ADD_EXCLUSION_ZONE',
              payload: { startX: brushData.startX, endX: brushData.endX },
            });
            break;
          case options.matrixGenerationExclusionZones.id: {
            const [from, to] = selectRange;
            dispatchPreferences({
              type: 'ADD_MATRIX_GENERATION_EXCLUSION_ZONE',
              payload: {
                zone: { from, to },
                nucleus: activeTab,
              },
            });

            break;
          }

          case options.inset.id:
            dispatch({
              type: 'ADD_INSET',
              payload: {
                startX: brushData.startX,
                endX: brushData.endX,
              },
            });
            break;

          default:
            shouldExecuteDefaultAction = true;
            break;
        }
      } else {
        shouldExecuteDefaultAction = true;
      }

      const tools = new Set<Tool>(['zoom']);
      // The region zoom is the tool action of the zoom tool, so it follows
      // the `general.invert` preference like the other tools' actions: it
      // is enabled when the primary key is activated (with `invert: false`
      // that means SHIFT + drag, with `invert: true` a plain drag).
      const isDefaultBrushEnabled =
        !tools.has(selectedTool) || (tools.has(selectedTool) && isPrimary);

      if (!shouldExecuteDefaultAction || selectedTool == null) {
        return;
      }

      if (isDefaultBrushEnabled) {
        dispatch({
          type: 'BRUSH_END',
          payload: {
            ...brushDataInPPM,
            axis: detectBrushing(brushData, {
              width,
              height,
              ...brushDetectionOptions,
              ...(align === 'stack' && { thresholdSize: 0 }),
            }).type,
          },
        });
      }

      propagateEvent();
    },
    [
      convertToPPM,
      isPrimaryKeyActivated,
      selectedTool,
      dispatch,
      spectrum,
      logger,
      dispatchPreferences,
      activeTab,
      defaultPeakShape,
      openAnalysisModal,
      width,
      height,
      align,
    ],
  );
  const handleInsetBrushEnd = useCallback<OnBrush>(
    (brushData) => {
      const brushDataInPPM = convertToPPM(brushData);

      //reset the brush start
      brushStartRef.current = null;

      if (!inset || brushData.mouseButton !== 'main') {
        return;
      }

      dispatch({
        type: 'BRUSH_END_INSET',
        payload: {
          insetKey: inset.id,
          startX: brushDataInPPM.startX,
          endX: brushDataInPPM.endX,
        },
      });
    },
    [convertToPPM, inset, dispatch],
  );

  const handleOnDoubleClick = useCallback(
    (event: MouseEvent) => {
      if (
        isPrimaryKeyActivated(event) &&
        selectedTool !== 'zoom' &&
        !isClickDebounced
      ) {
        return;
      }

      dispatch({
        type: 'FULL_ZOOM_OUT',
        payload: { zoomType: 'BIDIRECTIONAL' },
      });
    },
    [dispatch, isClickDebounced, isPrimaryKeyActivated, selectedTool],
  );

  const handleInsetOnDoubleClick = useCallback(
    (event: MouseEvent) => {
      if (isPrimaryKeyActivated(event) || !inset) {
        return;
      }

      dispatch({
        type: 'FULL_INSET_ZOOM_OUT',
        payload: { zoomType: 'BIDIRECTIONAL', insetKey: inset.id },
      });
    },
    [dispatch, isPrimaryKeyActivated, inset],
  );

  const handleZoom = useCallback<OnZoom>(
    (options) => {
      if (
        (showBoxPlot || showStocsy) &&
        options.altKey &&
        (selectedTool === 'zoom' ||
          selectedTool === 'matrixGenerationExclusionZones')
      ) {
        //change the matrix generation vertical scale
        dispatchPreferences({
          type: 'CHANGE_MATRIX_GENERATION_SCALE',
          payload: { nucleus: activeTab, zoomOptions: options },
        });
      } else {
        dispatch({
          type: 'SET_ZOOM',
          payload: {
            options: {
              ...options,
              invertScroll: currentPreferences.general.invertScroll,
            },
          },
        });
      }
    },
    [
      activeTab,
      dispatch,
      dispatchPreferences,
      currentPreferences.general.invertScroll,
      selectedTool,
      showBoxPlot,
      showStocsy,
    ],
  );
  const handleInsetZoom = useCallback<OnZoom>(
    (options) => {
      if (!inset) return;
      dispatch({
        type: 'SET_INSET_ZOOM',
        payload: { options, insetKey: inset.id },
      });
    },
    [dispatch, inset],
  );

  const mouseClick = useCallback<OnClick>(
    (event) => {
      if (!scaleState.scaleX) return;

      const xPPM = scaleState.scaleX().invert(event.x);

      Events.emit('mouseClick', {
        ...event,
        xPPM,
      });

      if (isPrimaryKeyActivated(event)) {
        switch (selectedTool) {
          case 'peakPicking': {
            const { x } = event;
            dispatch({
              type: 'ADD_PEAK',
              payload: { x, defaultPeakShape },
            });
            break;
          }
          case 'integral':
            dispatch({
              type: 'CUT_INTEGRAL',
              payload: { cutValue: xPPM },
            });
            break;
          case 'rangePicking': {
            if (!isSpectrum1D(spectrum)) break;

            const cutRanges = cutRange(spectrum, xPPM);

            dispatch({
              type: 'CUT_RANGE',
              payload: { ranges: cutRanges },
            });
            break;
          }
          case 'multipleSpectraAnalysis': {
            dispatchPreferences({
              type: 'CUT_SPECTRA_ANALYSIS',
              payload: { x: xPPM, nucleus: activeTab },
            });

            break;
          }
          case 'phaseCorrection':
            dispatch({
              type: 'SET_ONE_DIMENSION_PIVOT_POINT',
              payload: {
                value: event.x,
              },
            });

            break;
          case 'zoom':
          case 'matrixGenerationExclusionZones':
            if (!showStocsy) break;

            dispatchPreferences({
              type: 'CHANGE_MATRIX_GENERATION_STOCSY_CHEMICAL_SHIFT',
              payload: { nucleus: activeTab, chemicalShift: xPPM },
            });

            break;
          case 'baselineCorrection': {
            if (!isSpectrum1D(tempSpectrum)) break;

            const { x } = tempSpectrum.data;
            const lastX = x.at(-1);
            // Anchors outside of the data range would distort the baseline.
            if (lastX === undefined || xPPM < x[0] || xPPM > lastX) break;

            updateFilterOptions((prev) => {
              const { anchors = [], ...other } = prev || {};
              return {
                ...other,
                anchors: [...anchors, xPPM],
              };
            });
            break;
          }
          default:
            break;
        }
      }
    },
    [
      activeTab,
      defaultPeakShape,
      dispatch,
      dispatchPreferences,
      isPrimaryKeyActivated,
      scaleState,
      selectedTool,
      showStocsy,
      spectrum,
      tempSpectrum,
      updateFilterOptions,
    ],
  );

  if (inset) {
    return (
      <BrushTracker
        onBrush={handleInsetBrush}
        onBrushEnd={handleInsetBrushEnd}
        onDoubleClick={handleInsetOnDoubleClick}
        onZoom={handleInsetZoom}
        brushDetectionOptions={brushDetectionOptions}
        style={{
          width: '100%',
          height: '100%',
          margin: 'auto',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {children}
      </BrushTracker>
    );
  }

  return (
    <>
      <BrushTracker
        clickTriggerMode={isClickDebounced ? 'debounced' : 'native'}
        onBrush={handleBrush}
        onBrushEnd={handleBrushEnd}
        onDoubleClick={handleOnDoubleClick}
        onClick={mouseClick}
        onZoom={handleZoom}
        brushDetectionOptions={{
          ...brushDetectionOptions,
          ...(align === 'stack' && { thresholdSize: 0 }),
        }}
        style={{
          width: '100%',
          height: '100%',
          margin: 'auto',
          position: 'relative',
          overflow: 'hidden',
        }}
      >
        {children}
      </BrushTracker>
      {brushData && (
        <MultipletAnalysisModal
          isOpen={isOpenAnalysisModal}
          onClose={closeAnalysisModal}
          {...brushData}
        />
      )}
    </>
  );
}
