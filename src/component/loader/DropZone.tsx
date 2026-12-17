import styled from '@emotion/styled';
import type { ReactNode } from 'react';
import { useCallback, useState } from 'react';
import * as dropzone from 'react-dropzone';
import { LuUpload } from 'react-icons/lu';

import { useChartData } from '../context/ChartContext.js';
import { LoaderContext } from '../context/LoaderContext.js';
import { useCheckToolsVisibility } from '../hooks/useCheckToolsVisibility.js';
import { MetaImportationModal } from '../modal/metaImportation/MetaImportationModal.js';

import { useLoadFiles } from './useLoadFiles.js';

const DropContainer = styled.div`
  position: absolute;
  align-items: center;
  background-color: #b5b5b599;
  display: flex;
  flex-flow: column;
  height: 100%;
  justify-content: center;
  z-index: 8;

  svg {
    color: white;
    font-size: 3rem !important;
  }
`;

const DropText = styled.p`
  background-color: rgb(104 104 104);
  border-radius: 30px;
  color: white;
  margin: 0;
  padding: 1.5%;
`;

const Container = styled.div`
  display: flex;
  height: 100%;
`;

interface DropZoneProps {
  children: ReactNode;
}

export default function DropZone(props: DropZoneProps) {
  const { width, height } = useChartData();
  const isToolEnabled = useCheckToolsVisibility();
  const [metaInformationFile, openMetaInformationDialog] =
    useState<File | null>();

  const loadFiles = useLoadFiles(openMetaInformationDialog);

  const isImportEnabled = isToolEnabled('import');

  const {
    getRootProps,
    getInputProps,
    isDragActive,
    open: openImportDialog,
  } = dropzone.useDropzone({
    onDrop: loadFiles,
    noClick: true,
    noKeyboard: true,
    noDrag: !isImportEnabled,
  });

  const open = useCallback(() => {
    if (isImportEnabled) {
      openImportDialog();
    }
  }, [isImportEnabled, openImportDialog]);

  return (
    <LoaderContext value={open}>
      {metaInformationFile && (
        <MetaImportationModal
          isOpen
          file={metaInformationFile}
          onCloseDialog={() => openMetaInformationDialog(null)}
        />
      )}
      <Container {...getRootProps()} role="none">
        <input {...getInputProps({ 'aria-label': 'Import files' })} />
        {isDragActive && (
          <DropContainer
            style={{
              width: `${width}px`,
              height: `${height}px`,
              marginTop: '30px',
              marginLeft: '30px',
            }}
          >
            <LuUpload />
            <DropText>Drop your files here</DropText>
          </DropContainer>
        )}
        {props.children}
      </Container>
    </LoaderContext>
  );
}
