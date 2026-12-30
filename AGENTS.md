# Working on a5os.dev

Read [README.md](README.md) for commands and where content lives.

- Describe only what a published A5OS release does. Check each claim against the
  README and docs in the A5OS repository. Follow the release steps in the README when
  a build ships.
- Describe A5OS as a GNOME desktop. The site doesn't use the word Ubuntu, and
  `tests/site.py` checks for it. Where the base system matters, such as converting
  an existing installation, link to the requirements.
- Refresh artwork with `pnpm sync`. Don't edit files in `src/assets/` by hand.
- Keep the page static and usable without JavaScript. Load nothing from other
  domains.
- Text sits on the hero artwork. After changing it, inspect day and dusk at
  1280 × 720, 1440 × 900 and on a phone.
- Number keys are single-key shortcuts. Keep the switch in the footer that turns
  them off (WCAG 2.1.4).
- Run `pnpm check`, `pnpm build` and `tests/site.py`, then look at the
  screenshots before calling a visual change done.
