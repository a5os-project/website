// Show the builds in the signed metadata, so the page can't fall behind it.
const date = new Intl.DateTimeFormat('en', { dateStyle: 'medium', timeZone: 'UTC' });

for (const item of document.querySelectorAll<HTMLElement>('[data-suite]')) {
  void (async () => {
    const metadata = item.querySelector<HTMLAnchorElement>('[data-metadata]');
    if (!metadata) return;
    const response = await fetch(metadata.href, { cache: 'no-cache' });
    if (!response.ok) return;
    const text = await response.text();
    const version = text.match(/^X-A5OS-Version: (\d+\.\d+\.\d+)\+debian14\.(\d+(?:\.\d+)*)$/m);
    if (!version) return;
    const until = new Date(text.match(/^Valid-Until: (.+)$/m)?.[1] ?? '');
    item.querySelector('[data-build]')!.textContent = `${version[1]} Build ${version[2]}`;
    if (!Number.isNaN(until.getTime())) {
      const expired = until.getTime() < Date.now();
      item.querySelector('[data-validity]')!.textContent =
        `${expired ? 'Expired' : 'Valid until'} ${date.format(until)}`;
    }
  })().catch(() => {
    // Offline or blocked. The page keeps the build it was published with.
  });
}
