import {
  LuCopy,
  LuDownload,
  LuFile,
  LuFileDown,
  LuFileImage,
} from 'react-icons/lu';

import type { ToolbarPopoverMenuItem } from '../elements/ToolbarPopoverItem.js';

const IMPORT_MENU: ToolbarPopoverMenuItem[] = [
  {
    icon: <LuFile />,
    text: 'Import from file system (Press Ctrl+o)',
    data: {
      id: 'importFile',
    },
  },
  {
    icon: <LuFile />,
    text: 'Add JCAMP-DX from URL',
    data: {
      id: 'importJDX',
    },
  },
  {
    icon: <LuFile />,
    text: 'Generate spectrum from publication string',
    data: {
      id: 'importPublicationString',
    },
  },
  {
    icon: <LuFile />,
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
    icon: <LuFileDown />,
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
    icon: <LuFileDown />,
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
    icon: <LuDownload />,
    text: 'Export as SVG',
    data: {
      id: 'svg',
    },
  },
  {
    icon: <LuFileImage />,
    text: 'Export as PNG',
    data: {
      id: 'png',
    },
  },
  {
    icon: <LuCopy />,
    text: 'Copy image to clipboard (Press Ctrl+c)',
    data: {
      id: 'copy',
    },
  },
  {
    icon: <LuFileDown />,
    text: 'Export as NMReData',
    data: {
      id: 'nmre',
    },
  },
];

export { EXPORT_MENU, IMPORT_MENU };
