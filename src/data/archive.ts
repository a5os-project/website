// The page replaces these builds with the ones in the signed metadata.
export const channels = [
  {
    name: 'Stable',
    suite: 'forky-stable',
    build: '0.19.0 Build 3.1',
    text: 'The default for new A5OS 0.19 installations.',
  },
  {
    name: 'Testing',
    suite: 'forky-testing',
    build: '0.19.0 Build 3.6',
    text: 'For trying upcoming builds in a virtual machine.',
  },
];

// Keep every version whose packages or media were distributed. These links are
// how we provide the corresponding source.
export const sources = [
  {
    name: '0.19.0 Build 3.6',
    path: '0.19.0-3.6',
    base: '/debian/source',
    inventory: 'NOTICES.txt',
  },
  {
    name: '0.19.0 Build 3.5.2',
    path: '0.19.0-3.5.2',
    base: '/debian/source',
    inventory: 'NOTICES.txt',
  },
  {
    name: '0.19.0 Build 3.5.1',
    path: '0.19.0-3.5.1',
    base: '/debian/source',
    inventory: 'NOTICES.txt',
  },
  {
    name: '0.19.0 Build 3.5',
    path: '0.19.0-3.5',
    base: '/debian/source',
    inventory: 'NOTICES.txt',
  },
  {
    name: '0.19.0 Build 3.1',
    path: '0.19.0-3.1',
    base: '/debian/source',
    inventory: 'NOTICES.txt',
  },
  { name: '0.19.0 Build 3', path: '0.19.0-3', base: '/debian/source', inventory: 'NOTICES.txt' },
  { name: '0.18.0 Build 2.7', path: '0.18.0-2.7' },
  { name: '0.18.0 Build 2.6', path: '0.18.0-2.6' },
  { name: '0.18.0 Build 2.4', path: '0.18.0-2.4' },
  { name: '0.18.0 Build 2', path: '0.18.0-2' },
  { name: '0.18.0 Build 1', path: '0.18.0-1' },
  { name: '0.17.0 Build 8', path: '0.17.0-8' },
  { name: '0.17.0 Build 7', path: '0.17.0-7' },
  { name: '0.17.0 Build 6', path: '0.17.0-6' },
  { name: '0.15.1 Build 5.1', path: '0.15.1-5.1' },
  { name: '0.15.1 Build 5', path: 'build-5' },
];
