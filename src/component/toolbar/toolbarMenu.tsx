import {
  DocumentIcon,
  DownloadIcon,
  DuplicateIcon,
  MediaIcon,
} from '@blueprintjs/icons';

import type { ToolbarPopoverMenuItem } from '../elements/ToolbarPopoverItem.js';

const IMPORT_MENU: ToolbarPopoverMenuItem[] = [
  {
    icon: <DocumentIcon />,
    text: 'Import from file system (Press Ctrl+o)',
    data: {
      id: 'importFile',
    },
  },
  {
    icon: <DocumentIcon />,
    text: 'Add JCAMP-DX from URL',
    data: {
      id: 'importJDX',
    },
  },
  {
    icon: <DocumentIcon />,
    text: 'Generate spectrum from publication string',
    data: {
      id: 'importPublicationString',
    },
  },
  {
    icon: <DocumentIcon />,
    text: 'Import meta information',
    data: {
      id: 'importMetaInformation',
    },
  },
] as const;

type ExportMenuItemsId =
  | 'nmrium_archive'
  | 'advance_save'
  | 'svg'
  | 'png'
  | 'copy'
  | 'nmre'
  | 'exportAsJcamp';
export type ExportMenuItems = Array<
  ToolbarPopoverMenuItem<{ id: ExportMenuItemsId }>
>;
const EXPORT_MENU: ExportMenuItems = [
  {
    icon: <DownloadIcon />,
    text: 'Save data',
    tooltip: {
      title: 'Save data',
      shortcuts: ['CTRL', 's'],
    },
    data: {
      id: 'nmrium_archive',
    },
  },
  {
    icon: <DownloadIcon />,
    text: 'Save as',
    tooltip: {
      title: 'Save as',
      shortcuts: ['CTRL', '⇧', 's'],
    },
    data: {
      id: 'advance_save',
    },
  },
  {
    icon: <DownloadIcon />,
    text: 'Export as SVG',
    data: {
      id: 'svg',
    },
  },
  {
    icon: <MediaIcon />,
    text: 'Export as PNG',
    data: {
      id: 'png',
    },
  },
  {
    icon: <DuplicateIcon />,
    text: 'Copy image to clipboard (Press Ctrl+c)',
    data: {
      id: 'copy',
    },
  },
  {
    icon: <DownloadIcon />,
    text: 'Export as NMReData',
    data: {
      id: 'nmre',
    },
  },
];

export { EXPORT_MENU, IMPORT_MENU };
