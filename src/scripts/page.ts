const all = <T extends HTMLElement>(selector: string) =>
  Array.from(document.querySelectorAll<T>(selector));
const one = <T extends HTMLElement>(selector: string) => document.querySelector<T>(selector);

function store(key: string, value: string) {
  try {
    localStorage.setItem(key, value);
  } catch {
    // Private windows can refuse storage. The choice still applies to this visit.
  }
}

function read(key: string) {
  try {
    return localStorage.getItem(key);
  } catch {
    return null;
  }
}

// Day and dusk
const toggle = one<HTMLButtonElement>('[data-theme-toggle]');
const prefersDusk = matchMedia('(prefers-color-scheme: dark)');
let theme = window.a5.theme;
const current = () => theme ?? (prefersDusk.matches ? 'dusk' : 'day');

function label() {
  if (!toggle) return;
  const name = current() === 'dusk' ? 'Dusk' : 'Day';
  toggle.querySelector('[data-theme-label]')!.textContent = name;
  toggle.setAttribute(
    'aria-label',
    `Appearance: ${name}. Switch to ${name === 'Day' ? 'dusk' : 'day'}`,
  );
}

if (toggle) {
  toggle.hidden = false;
  label();
  prefersDusk.addEventListener('change', label);
  toggle.addEventListener('click', () => {
    theme = current() === 'dusk' ? 'day' : 'dusk';
    store('theme', theme);
    const change = async () => {
      window.a5.paint(theme);
      label();
      await one<HTMLImageElement>('[data-wallpaper] img')
        ?.decode()
        .catch(() => {});
    };
    if (document.startViewTransition && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      document.startViewTransition(change);
    } else {
      void change();
    }
  });
}

// Mark the workspace in view
const tabs = all<HTMLAnchorElement>('[data-workspace]');
const sections = tabs
  .map((tab) => document.getElementById(tab.dataset.workspace!))
  .filter((section) => section !== null);

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      for (const tab of tabs) {
        if (tab.dataset.workspace === entry.target.id) tab.setAttribute('aria-current', 'true');
        else tab.removeAttribute('aria-current');
      }
    }
  },
  { rootMargin: '-45% 0px -54% 0px' },
);
for (const section of sections) watcher.observe(section);

// Keep a full workspace in view on resize. Leave partial scrolls alone.
if (sections.length) {
  let aligned: HTMLElement | undefined;
  addEventListener('scrollend', () => {
    aligned = sections.find(
      (section) => Math.abs(section.getBoundingClientRect().bottom - innerHeight) <= 1,
    );
  });
  addEventListener('resize', () => aligned?.scrollIntoView({ behavior: 'instant' }));
}

// Number keys switch workspaces. WCAG 2.1.4 asks for a way to turn
// single-key shortcuts off, which lives in the footer.
const numberToggle = one<HTMLButtonElement>('[data-number-toggle]');
const numberHint = one('[data-number-hint]');
const hasKeyboard = matchMedia('(hover: hover) and (pointer: fine)').matches;
let numbers = read('number-keys') !== 'off';

function showNumbers() {
  if (numberHint) numberHint.hidden = !(hasKeyboard && numbers);
  if (!numberToggle) return;
  numberToggle.hidden = sections.length === 0;
  numberToggle.setAttribute('aria-pressed', String(numbers));
  numberToggle.querySelector('[data-number-state]')!.textContent = numbers ? 'on' : 'off';
}

showNumbers();
numberToggle?.addEventListener('click', () => {
  numbers = !numbers;
  store('number-keys', numbers ? 'on' : 'off');
  showNumbers();
});
addEventListener('keydown', (event) => {
  if (!numbers || event.repeat || event.ctrlKey || event.metaKey || event.altKey) return;
  if (viewer?.open) return;
  if (sections.length && /^[1-5]$/.test(event.key)) tabs[Number(event.key) - 1]?.click();
});

// Shortcut explorer
for (const root of all('[data-tabs]')) {
  const list = root.querySelector<HTMLElement>('[role=tablist]')!;
  const buttons = Array.from(list.querySelectorAll<HTMLButtonElement>('[role=tab]'));
  const panels = buttons.map((button) => {
    const panel = document.getElementById(button.getAttribute('aria-controls')!)!;
    panel.setAttribute('role', 'tabpanel');
    panel.setAttribute('aria-labelledby', button.id);
    return panel;
  });
  const vertical = matchMedia('(min-width: 64rem)');
  const reveal = (button: HTMLElement) => {
    if (!vertical.matches) {
      list.scrollTo({ left: button.offsetLeft + (button.offsetWidth - list.clientWidth) / 2 });
    }
  };
  const orient = () => {
    list.setAttribute('aria-orientation', vertical.matches ? 'vertical' : 'horizontal');
    reveal(buttons.find((button) => button.tabIndex === 0)!);
  };
  orient();
  vertical.addEventListener('change', orient);
  const select = (index: number) => {
    buttons.forEach((button, i) => {
      button.setAttribute('aria-selected', String(i === index));
      button.tabIndex = i === index ? 0 : -1;
      panels[i]!.toggleAttribute('data-active', i === index);
    });
    reveal(buttons[index]!);
  };
  buttons.forEach((button, index) => {
    button.addEventListener('click', () => select(index));
    button.addEventListener('keydown', (event) => {
      const last = buttons.length - 1;
      const target = {
        [vertical.matches ? 'ArrowDown' : 'ArrowRight']: index === last ? 0 : index + 1,
        [vertical.matches ? 'ArrowUp' : 'ArrowLeft']: index === 0 ? last : index - 1,
        Home: 0,
        End: last,
      }[event.key];
      if (target === undefined) return;
      event.preventDefault();
      select(target);
      buttons[target]!.focus({ preventScroll: !vertical.matches });
    });
  });
  // Hidden panels defer their images. Fetch them once the section is close.
  new IntersectionObserver(
    (entries, observer) => {
      if (!entries.some((entry) => entry.isIntersecting)) return;
      observer.disconnect();
      for (const image of root.querySelectorAll('img')) image.loading = 'eager';
    },
    { rootMargin: '400px' },
  ).observe(root);
}

// Screenshots still link to the full image without scripting.
const viewer = one<HTMLDialogElement>('.screenshot-viewer');
if (viewer?.showModal) {
  const title = viewer.querySelector('#viewer-title')!;
  const frame = viewer.querySelector<HTMLElement>('.viewer-image')!;
  const size = viewer.querySelector<HTMLButtonElement>('[data-size]')!;
  const close = viewer.querySelector<HTMLButtonElement>('[data-close]')!;
  const image = new Image();
  frame.append(image);

  function fit() {
    frame.removeAttribute('data-zoomed');
    frame.removeAttribute('tabindex');
    size.textContent = 'Actual size';
    size.hidden = image.width >= image.naturalWidth;
  }

  image.addEventListener('load', fit);
  addEventListener('resize', () => {
    if (viewer.open) fit();
  });
  size.addEventListener('click', () => {
    if (frame.hasAttribute('data-zoomed')) {
      fit();
    } else {
      frame.setAttribute('data-zoomed', '');
      frame.tabIndex = 0;
      size.textContent = 'Fit';
    }
  });
  close.addEventListener('click', () => viewer.close());
  viewer.addEventListener('close', () => image.removeAttribute('src'));
  viewer.addEventListener('click', (event) => {
    if (event.target === viewer) viewer.close();
  });
  for (const link of all<HTMLAnchorElement>('[data-screenshot]')) {
    link.setAttribute('aria-haspopup', 'dialog');
    link.addEventListener('click', (event) => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      title.textContent = link.dataset.screenshot!;
      image.alt = link.querySelector('img')!.alt;
      image.src = link.href;
      viewer.showModal();
      fit();
    });
  }
}

// Copy buttons
for (const button of all<HTMLButtonElement>('[data-copy]')) {
  const code = button.parentElement!.querySelector('code')!;
  const status = button.parentElement!.querySelector('.copy-status')!;
  button.hidden = false;
  let timer = 0;
  button.addEventListener('click', async () => {
    clearTimeout(timer);
    status.textContent = '';
    try {
      await navigator.clipboard.writeText(code.textContent);
      button.textContent = 'Copied';
      timer = window.setTimeout(() => (button.textContent = 'Copy'), 2000);
    } catch {
      window.getSelection()?.selectAllChildren(code);
      button.textContent = 'Retry';
      status.textContent = 'Copy failed. Press Ctrl+C or Command+C, or choose Copy from the menu.';
    }
  });
}
