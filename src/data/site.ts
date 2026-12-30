const repo = 'https://github.com/a5os-project/a5os';

export const site = {
  title: 'A5OS · A keyboard-first GNOME desktop',
  description:
    'A5OS is a free, open source operating system with its own launcher, dock, native apps and sign-in screen, built on GNOME and designed around the keyboard.',
};

export const links = {
  repo,
  website: 'https://github.com/a5os-project/website',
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
