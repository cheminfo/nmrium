import type { CoreReadReturn } from '@zakodium/nmrium-core';
import { useEffect, useState } from 'react';

import { demoCore } from '../utility/core.ts';
import { DemoNMRium } from '../utility/demo_nmrium.tsx';

interface SingleViewProps {
  path: string;
}
export default function SingleView(props: SingleViewProps) {
  const { path } = props;

  const [data, setData] = useState<CoreReadReturn>();

  useEffect(() => {
    let canceled = false;
    void demoCore
      .readFromWebSource({ entries: [{ relativePath: path }] })
      .then((result) => {
        if (canceled) return;

        setData(result);
      });

    return () => {
      canceled = true;
    };
  }, [path]);

  return (
    <div
      style={{
        height: '100%',
        display: 'flex',
        flexDirection: 'column',
        marginLeft: 30,
      }}
    >
      <h5
        style={{
          fontWeight: 700,
          fontSize: '1.5em',
          lineHeight: '1.4em',
          marginBottom: '15px',
        }}
      >
        Display and process 1D NMR spectra from a JCAMP-DX file
      </h5>
      {path && (
        <p
          style={{
            marginTop: '-10px',
            marginBottom: '1rem',
            fontWeight: 400,
            color: '#9a9a9a',
            fontSize: '0.7142em',
          }}
        >
          {path}
        </p>
      )}
      <DemoNMRium state={data?.state} aggregator={data?.aggregator} />
    </div>
  );
}
