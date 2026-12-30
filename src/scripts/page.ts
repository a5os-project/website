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

// Decode the images of the next workspace early, so none of them flash in on the way.
function prepare(section?: HTMLElement) {
  for (const image of section?.querySelectorAll('img') ?? []) {
    image.loading = 'eager';
    image.decode().catch(() => {});
  }
}

const watcher = new IntersectionObserver(
  (entries) => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      prepare(sections[sections.indexOf(entry.target as HTMLElement) + 1]);
      for (const tab of tabs) {
        if (tab.dataset.workspace === entry.target.id) tab.setAttribute('aria-current', 'true');
        else tab.removeAttribute('aria-current');
      }
    }
  },
  { rootMargin: '-45% 0px -54% 0px' },
);
for (const section of sections) watcher.observe(section);

// motion.css plays a workspace's entrance each time you scroll down to it.
// Workspaces you scroll back up to are already in place.
const arrivals = new IntersectionObserver(
  (entries) => {
    for (const { target, intersectionRatio, boundingClientRect } of entries) {
      if (intersectionRatio >= 0.5) target.removeAttribute('data-below');
      else if (intersectionRatio < 0.02 && boundingClientRect.top > 0)
        target.setAttribute('data-below', '');
    }
  },
  { threshold: [0.02, 0.5] },
);
for (const section of sections) arrivals.observe(section);

// Glide between workspaces. The browser's own smooth scrolling is over before the
// cards from motion.css can be seen, and it stops short when the target changes.
const still = matchMedia('(prefers-reduced-motion: reduce)');
let heading: HTMLElement | undefined;
let frame = 0;
let speed = 0;

function glide(stop: HTMLElement) {
  if (still.matches) {
    land();
    stop.scrollIntoView();
    return;
  }
  cancelAnimationFrame(frame);
  const root = document.documentElement;
  const from = scrollY;
  const top = from + stop.getBoundingClientRect().top - one('.bar')!.offsetHeight;
  const change = Math.min(top, root.scrollHeight - innerHeight) - from;
  const duration = Math.min(700 + (150 * Math.abs(change)) / innerHeight, 1300);
  // Carry the current speed over, so changing direction halfway stays smooth.
  const push = speed * duration;
  const start = performance.now();
  heading = stop;
  root.style.scrollSnapType = 'none';

  const step = (now: number) => {
    const t = Math.min(Math.max((now - start) / duration, 0), 1);
    speed = (6 * change * t * (1 - t) + push * (1 - t) * (1 - 3 * t)) / duration;
    scrollTo({
      top: from + change * t * t * (3 - 2 * t) + push * t * (1 - t) ** 2,
      behavior: 'instant',
    });
    if (t < 1) frame = requestAnimationFrame(step);
    else land();
  };
  frame = requestAnimationFrame(step);
}

function land() {
  cancelAnimationFrame(frame);
  heading = undefined;
  speed = 0;
  document.documentElement.style.scrollSnapType = '';
}

// Resizing moves every workspace, so go straight to the one it was heading for.
addEventListener('resize', () => {
  if (!heading) return;
  heading.scrollIntoView({ behavior: 'instant' });
  land();
});

// Going back or forward restores its own position. Don't pull the page away from it.
addEventListener('popstate', land);

for (const link of all<HTMLAnchorElement>('a[href*="#"]')) {
  const stop = sections.find((section) => `#${section.id}` === link.hash);
  if (!stop || link.origin + link.pathname !== location.origin + location.pathname) continue;
  link.addEventListener('click', (event) => {
    if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
    if (still.matches) {
      land();
      return;
    }
    event.preventDefault();
    if (location.hash !== link.hash) history.pushState(null, '', link.hash);
    stop.focus({ preventScroll: true });
    glide(stop);
  });
}

// A wheel notch can be too short to reach the next native snap point.
if (sections.length) {
  const stops = [...sections, one('footer')!];
  let lastWheel = 0;
  let lastDelta = 0;
  let distance = 0;
  let moved = false;
  addEventListener(
    'wheel',
    (event) => {
      if (event.defaultPrevented || viewer?.open) return;
      if (event.ctrlKey || event.shiftKey || event.metaKey || event.altKey) return;
      if (Math.abs(event.deltaX) >= Math.abs(event.deltaY)) return;

      // Treat the momentum at the end of a trackpad swipe as part of the same gesture.
      // It keeps shrinking, so a short pause before a smaller movement isn't a new one.
      const pause = event.timeStamp - lastWheel;
      const fading = Math.abs(event.deltaY) < Math.abs(lastDelta);
      if (pause > (fading ? 500 : 180) || distance * event.deltaY < 0) {
        distance = 0;
        moved = false;
      }
      lastWheel = event.timeStamp;
      lastDelta = event.deltaY;
      if (moved) {
        event.preventDefault();
        return;
      }

      const direction = Math.sign(event.deltaY);
      let next: HTMLElement | undefined;
      if (heading) {
        next = stops[stops.indexOf(heading) + direction];
      } else {
        const index = stops.findIndex(
          (stop) => Math.abs(stop.getBoundingClientRect().bottom - innerHeight) <= 1,
        );
        if (index < 0) return;
        const stop = stops[index]!;
        next = stops[index + direction];
        if (!next || stop.getBoundingClientRect().top < 0) return;

        // Let long workspaces scroll normally until the reader reaches the edge.
        const remaining = stop.scrollHeight - stop.clientHeight - stop.scrollTop;
        if (direction > 0 ? remaining > 1 : stop.scrollTop > 1) return;
      }

      event.preventDefault();
      if (!next) return;
      distance += event.deltaY;
      if (event.deltaMode === WheelEvent.DOM_DELTA_PIXEL && Math.abs(distance) < 24) return;
      moved = true;
      glide(next);
    },
    { passive: false },
  );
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
