import { lazy, memo } from 'react';

export const possibleViews = {
  AuoProcessingView: memo(lazy(() => import('./AutoProcessingView.tsx'))),
  BenchtopNMRWorkspace: memo(lazy(() => import('./BenchtopNMRWorkspace.js'))),
  ControllableHighlight: memo(lazy(() => import('./ControllableHighlight.js'))),
  CustomWorkspace: memo(lazy(() => import('./CustomWorkspace.js'))),
  Exam: memo(lazy(() => import('./Exam.js'))),
  Exercise: memo(lazy(() => import('./Exercise.js'))),
  MinimalCore: memo(lazy(() => import('./minimal_core.tsx'))),
  Prediction: memo(lazy(() => import('./Prediction.js'))),
  RefAPI: memo(lazy(() => import('./RefAPI.js'))),
  Simulation: memo(lazy(() => import('./Simulation.js'))),
  SingleView: memo(lazy(() => import('./SingleView.js'))),
  SnapshotView: memo(lazy(() => import('./SnapshotView.js'))),
  Teaching: memo(lazy(() => import('./Teaching.js'))),
  Test: memo(lazy(() => import('./Test.js'))),
  TwoInstances: memo(lazy(() => import('./TwoInstances.js'))),
  VersionedWorkspaces: memo(lazy(() => import('./VersionedWorkspaces.js'))),
  View: memo(lazy(() => import('./View.js'))),
  WebSourceView: memo(lazy(() => import('./WebSourceView.js'))),
  PluginUI: memo(lazy(() => import('./PluginUI.js'))),
};
