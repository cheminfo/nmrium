import type { NMRiumProps } from '../../component/main/index.js';
import { NMRium } from '../../component/main/index.js';

import { demoCore } from './core.ts';

/**
 * `NMRium` component used by the demo views.
 * Unless `core` is passed, it uses `demoCore`, which has all the plugins from
 * `@zakodium/nmrium-core-plugins` registered.
 */
export function DemoNMRium(props: NMRiumProps) {
  const { core = demoCore, ...otherProps } = props;
  return <NMRium core={core} {...otherProps} />;
}
