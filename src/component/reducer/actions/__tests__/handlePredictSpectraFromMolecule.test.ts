import { FifoLogger } from 'fifo-logger';
import { produce } from 'immer';
import type { PredictionBase2D } from 'nmr-processing';
import { Molecule } from 'openchemlib';
import { expect, test, vi } from 'vitest';

import { getDefaultPredictionOptions } from '../../../../data/PredictionManager.js';
import { getInitialState } from '../../Reducer.js';
import { handlePredictSpectraFromMolecule } from '../MoleculeActions.js';

type PredictAction = Parameters<typeof handlePredictSpectraFromMolecule>[1];
type PredictDraft = Parameters<typeof handlePredictSpectraFromMolecule>[0];

const molfile = Molecule.fromSmiles('C').toMolfile();

function emptyHmbcPrediction(): PredictionBase2D {
  return { joinedSignals: [], signals: [], zones: [], nuclei: ['1H', '13C'] };
}

const successHmbcPrediction: PredictionBase2D = {
  ...emptyHmbcPrediction(),
  signals: [
    {
      id: 'signal-1',
      x: { delta: 1.2, diaIDs: [], atoms: [] },
      y: { delta: 20, diaIDs: [], atoms: [] },
      peaks: [
        {
          id: 'peak-1',
          x: 1.2,
          y: 20,
          z: 100,
          minX: 1.1,
          maxX: 1.3,
          maxY: 20,
          minY: 20,
        },
      ],
    },
  ] satisfies PredictionBase2D['signals'],
};

/**
 * run the handler like the reducer does: inside an immer draft
 */
function runPredict(
  action: 'add' | 'save',
  predictedSpectra?: { hmbc: PredictionBase2D },
  molecule?: PredictAction['payload']['molecule'],
  state: PredictDraft = getInitialState(),
) {
  predictedSpectra ??= { hmbc: emptyHmbcPrediction() };
  const logger = new FifoLogger();
  const warn = vi.spyOn(logger, 'warn');
  const options = getDefaultPredictionOptions();
  options.spectra = {
    proton: false,
    carbon: false,
    cosy: false,
    hsqc: false,
    hmbc: true,
  };
  const predictAction = {
    type: 'PREDICT_SPECTRA',
    payload: {
      logger,
      options,
      predictedSpectra,
      molecule: molecule ?? { id: 'mol-1', molfile },
      action,
    },
  } satisfies PredictAction;

  const nextState = produce(state, (draft) => {
    handlePredictSpectraFromMolecule(draft, predictAction);
  });
  return { state: nextState, warn };
}

test('an empty 2D prediction adds no spectrum and no contour levels', () => {
  const { state, warn } = runPredict('add', undefined, {
    id: 'mol-1',
    label: 'Methanol',
    molfile,
  });

  expect(state.data).toHaveLength(0);
  expect(state.view.spectraContourLevels).toEqual({});
  expect(state.view.predictions).toEqual({});
  expect(warn.mock.calls).toEqual([
    ['HMBC prediction for Methanol is empty: no spectrum was simulated.'],
  ]);
});

test.each([undefined, ''])('omits the molecule name for label %j', (label) => {
  const { warn } = runPredict('add', undefined, {
    id: 'mol-1',
    label,
    molfile,
  });

  expect(warn.mock.calls).toEqual([
    ['HMBC prediction is empty: no spectrum was simulated.'],
  ]);
});

test('an all-empty save re-prediction keeps the previously saved spectra', () => {
  const { state: withSpectra } = runPredict('add', {
    hmbc: successHmbcPrediction,
  });

  const priorIds = withSpectra.data.map((spectrum) => spectrum.id);
  const priorMoleculeId = withSpectra.molecules[0].id;
  expect(priorIds).toHaveLength(1);
  expect(priorMoleculeId).toBeTruthy();

  const { state: afterSave } = runPredict(
    'save',
    { hmbc: emptyHmbcPrediction() },
    withSpectra.molecules[0],
    withSpectra,
  );

  expect(afterSave.view.predictions[priorMoleculeId]).toEqual([priorIds[0]]);
  expect(afterSave.data.map((spectrum) => spectrum.id)).toEqual(priorIds);
  expect(afterSave.view.predictions).toEqual(withSpectra.view.predictions);
  expect(afterSave.view.spectraContourLevels).toEqual(
    withSpectra.view.spectraContourLevels,
  );
  expect(afterSave.molecules.map((molecule) => molecule.id)).toEqual([
    priorMoleculeId,
  ]);
});
