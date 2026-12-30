interface Shortcut {
  keys: string[];
  title: string;
  text: string;
  image: string;
  alt: string;
  /** Fit the whole capture instead of trimming a 16:10 screen to 16:9. */
  whole?: boolean;
}

export const shortcuts: Shortcut[] = [
  {
    keys: ['Super'],
    title: 'Start menu',
    text: 'Type to search apps, files, windows and settings. Enter 42 * 19 or 5 mi to km to get the answer.',
    image: 'lumen-start',
    alt: 'The Start menu open over the desktop, with a search field above Apps, Windows, Files and System',
  },
  {
    keys: ['Super', 'Alt', '↑'],
    title: 'Workspace overview',
    text: 'See all five workspaces at once. Drag a window to another one, or select it with Tab and move it with Shift and an arrow key.',
    image: 'overview',
    whole: true,
    alt: 'Five workspace previews with a window selected in workspace four',
  },
  {
    keys: ['Alt', 'Tab'],
    title: 'Window switcher',
    text: 'Pick from live previews of the windows on this workspace. Use the arrow keys to move around the grid.',
    image: 'switcher',
    whole: true,
    alt: 'Eleven window previews in three rows with Meeting notes selected',
  },
  {
    keys: ['Super', 'S'],
    title: 'Control Center',
    text: 'Set the volume for each app, pause what’s playing or keep the screen awake.',
    image: 'control-center',
    alt: 'Control Center with volume, dark style, playback and per-app volume controls',
  },
  {
    keys: ['Super', 'M'],
    title: 'Notifications and calendar',
    text: 'Act on a notification, check your agenda or see the time in another city.',
    image: 'calendar',
    alt: 'Grouped notifications beside a month view, an agenda and world clocks',
  },
  {
    keys: ['Super', 'Ctrl', 'Space'],
    title: 'Wallpaper picker',
    text: 'Browse three landscapes, each painted for day and dusk. Hold Space to see one in full.',
    image: 'wallpaper',
    alt: 'A row of slanted wallpaper cards with Ascent Dusk in the center',
  },
  {
    keys: ['Super', 'Esc'],
    title: 'Power',
    text: 'Lock, suspend, log out, restart or shut down. Cancel is selected first.',
    image: 'power',
    alt: 'The power menu with five actions and Cancel focused',
  },
];

export const more = [
  { keys: ['Super', '1–5'], text: 'Switch workspace' },
  { keys: ['Super', 'J'], text: 'Tile two windows' },
  { keys: ['Super', 'Enter'], text: 'Open a terminal' },
  { keys: ['F12'], text: 'Drop down the quick terminal' },
  { keys: ['Print Screen'], text: 'Capture the screen' },
  { keys: ['Super', 'Ctrl', 'L'], text: 'Lock' },
];
