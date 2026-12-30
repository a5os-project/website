export const apps = [
  {
    name: 'Files',
    text: 'Press Space for a quick look. Open a ZIP, 7z or RAR and check what’s inside before you extract it.',
    image: 'files',
    capture: 'harbor/docs/preview.png',
    icon: 'org.a5os.Files',
    alt: 'Files showing a Pictures folder with a preview of the selected photo',
  },
  {
    name: 'Preview',
    text: 'Press Ctrl+C and drag to copy part of a photo or PDF page. No export needed.',
    image: 'preview',
    capture: 'artwork/previews/preview.png',
    icon: 'org.a5os.Preview',
    alt: 'Preview showing the first page of an illustrated PDF',
  },
  {
    name: 'System Monitor',
    text: 'Find the busy process, then inspect its threads, files and connections.',
    image: 'monitor',
    capture: 'artwork/previews/monitor.png',
    icon: 'org.a5os.Monitor',
    alt: 'System Monitor with a graph for each of 28 logical processors',
  },
  {
    name: 'Settings',
    text: 'Search 19 sections with Ctrl+F and rebind any A5OS shortcut.',
    image: 'settings',
    capture: 'artwork/previews/settings.png',
    icon: 'org.a5os.Settings',
    alt: 'The Shortcuts section of Settings with a search field',
  },
  {
    name: 'Disks',
    text: 'See partitions, free space and drive health.',
    image: 'disks',
    capture: 'artwork/previews/disks.png',
    icon: 'org.a5os.Disks',
    alt: 'Disks showing the volumes on a 1 TB drive',
  },
  {
    name: 'Screen Capture',
    text: 'Grab an area, a window or a long scrolling page, then annotate or redact it.',
    image: 'screen-capture',
    capture: 'artwork/previews/screen-capture.png',
    icon: 'org.a5os.ScreenCapture',
    alt: 'Screen Capture with an arrow and a rectangle drawn on a screenshot',
  },
  {
    name: 'Editor',
    text: 'Write plain text, Markdown, code or JSON.',
    image: 'editor',
    capture: 'artwork/previews/editor.png',
    icon: 'org.a5os.Editor',
    alt: 'A Markdown document open in Editor',
  },
  {
    name: 'Player',
    text: 'Play local video and audio. Press P for the compact view.',
    image: 'player',
    capture: 'artwork/previews/player.png',
    icon: 'org.a5os.Player',
    alt: 'Player showing a lighthouse at dusk and a timeline',
  },
];

/** Windows per row on wide screens. */
export const rows = [2, 3, 3];
