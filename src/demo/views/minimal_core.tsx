// Do not use `DemoNMRium` here: this view must render `NMRium` without a `core`
// prop, so it falls back to the default minimal core.
import { NMRium } from '../../component/main/index.js';

export default function MinimalCore() {
  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
      }}
    >
      <NMRium />
    </div>
  );
}
