const repo = 'https://github.com/a5os-project/a5os';

export const site = {
  title: 'A5OS · A keyboard-first GNOME desktop',
  description:
    'A5OS Horizon is a keyboard-first GNOME desktop built on Debian 14. Explore the native apps, shortcuts and installation status of A5OS 0.19.',
};

export const links = {
  repo,
  website: 'https://github.com/a5os-project/website',
  installer: `${repo}/blob/main/installer/README.md#try-the-wizard-safely`,
  checklist: `${repo}/blob/main/docs/first-release.md`,
  shortcuts: `${repo}/blob/main/docs/shortcuts.md`,
  agents: `${repo}/blob/main/packages/a5os-desktop/usr/share/doc/a5os-desktop/agents.md`,
  development: `${repo}/blob/main/docs/development.md`,
  issues: `${repo}/issues/new/choose`,
  security: `${repo}/security/advisories/new`,
  license: `${repo}/blob/main/LICENSE`,
  archive: 'https://apt.a5os.dev/',
};

/** The page is laid out like the desktop, as five numbered workspaces. */
export const workspaces = [
  { id: 'home', label: 'Home' },
  { id: 'shortcuts', label: 'Shortcuts' },
  { id: 'apps', label: 'Apps' },
  { id: 'agents', label: 'Agents' },
  { id: 'install', label: 'Install' },
] as const;
