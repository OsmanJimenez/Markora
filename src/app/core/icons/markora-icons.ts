import type { AtralumeIconDefinition } from '@osmanjimenez/atralume/icon';

export const MARKORA_ICONS: readonly AtralumeIconDefinition[] = [
  {
    name: 'mk-plus',
    paths: ['M12 5v14M5 12h14'],
    category: 'actions',
  },
  {
    name: 'mk-upload',
    paths: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M17 8l-5-5-5 5', 'M12 3v12'],
    category: 'actions',
  },
  {
    name: 'mk-clipboard',
    paths: [
      'M9 2h6a1 1 0 0 1 1 1v2a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1z',
      'M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2',
    ],
    category: 'actions',
  },
  {
    name: 'mk-search',
    paths: ['M11 19a8 8 0 1 0 0-16 8 8 0 0 0 0 16z', 'M21 21l-4.35-4.35'],
    category: 'actions',
  },
  {
    name: 'mk-download',
    paths: ['M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4', 'M7 10l5 5 5-5', 'M12 15V3'],
    category: 'actions',
  },
  {
    name: 'mk-copy',
    paths: [
      'M11 9h9a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-9a2 2 0 0 1-2-2v-9a2 2 0 0 1 2-2z',
      'M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1',
    ],
    category: 'actions',
  },
  {
    name: 'mk-sidebar',
    paths: ['M5 3h14a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M9 3v18'],
    category: 'navigation',
  },
  {
    name: 'mk-sun',
    paths: [
      'M12 16a4 4 0 1 0 0-8 4 4 0 0 0 0 8z',
      'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41',
    ],
    category: 'actions',
  },
  {
    name: 'mk-moon',
    paths: ['M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9z'],
    category: 'actions',
  },
  {
    name: 'mk-monitor',
    paths: ['M4 3h16a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2z', 'M8 21h8M12 17v4'],
    category: 'actions',
  },
  {
    name: 'mk-settings',
    paths: [
      'M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z',
      'M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 1 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 1 1-2.83-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 1 1 2.83-2.83l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 1 1 2.83 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z',
    ],
    category: 'actions',
  },
  {
    name: 'mk-diff',
    paths: ['M12 3v18', 'M5 8h4M7 6v4', 'M15 16h4'],
    category: 'actions',
  },
  {
    name: 'mk-trash',
    paths: [
      'M3 6h18',
      'M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6',
      'M8 6V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2',
    ],
    category: 'actions',
  },
  {
    name: 'mk-edit',
    paths: ['M12 20h9', 'M16.5 3.5a2.12 2.12 0 1 1 3 3L7 19l-4 1 1-4z'],
    category: 'actions',
  },
  {
    name: 'mk-rotate-ccw',
    paths: ['M3 12a9 9 0 1 0 9-9 9.75 9.75 0 0 0-6.74 2.74L3 8', 'M3 3v5h5'],
    category: 'actions',
  },
  {
    name: 'mk-close',
    paths: ['M18 6L6 18', 'M6 6l12 12'],
    category: 'actions',
  },
  {
    name: 'mk-command',
    paths: ['M4 17l6-6-6-6', 'M12 19h8'],
    category: 'actions',
  },
  {
    name: 'mk-focus',
    paths: ['M8 3H5a2 2 0 0 0-2 2v3', 'M21 8V5a2 2 0 0 0-2-2h-3', 'M3 16v3a2 2 0 0 0 2 2h3', 'M16 21h3a2 2 0 0 0 2-2v-3'],
    category: 'actions',
  },
  {
    name: 'mk-toc',
    paths: ['M8 6h13', 'M8 12h13', 'M8 18h13', 'M3 6h.01', 'M3 12h.01', 'M3 18h.01'],
    category: 'navigation',
  },
  {
    name: 'mk-diagnostics',
    paths: ['M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10z', 'M12 8v4', 'M12 16h.01'],
    category: 'actions',
  },
  {
    name: 'mk-format',
    paths: ['M4 7h16', 'M4 12h10', 'M4 17h14'],
    category: 'actions',
  },
];
