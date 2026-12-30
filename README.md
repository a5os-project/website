# a5os.dev

The website for [A5OS](https://github.com/a5os-project/a5os), a keyboard-first
GNOME desktop. The [home page](https://a5os.dev) is laid out like the desktop as
five numbered workspaces. Press **1** to **5** to move between them. The project
also builds the home page of the [update archive](https://apt.a5os.dev). Both are
static and made with [Astro](https://astro.build/).

## Develop

You need Node.js 22.23 or newer and pnpm.

```sh
pnpm install
pnpm dev        # http://127.0.0.1:4321, archive page at /apt/
pnpm check      # formatting and types
pnpm build      # static site in dist/
```

The first build encodes every image and takes about a minute. Later builds
reuse the cache and finish in seconds.

After a build, run the browser checks. They serve `dist/` on a loopback port
and cover the number keys, scroll effects, day and dusk, the shortcut viewer,
copy buttons, the archive page, the page without JavaScript and layouts from 320
to 2560 pixels wide. `SCREENSHOTS` sets an optional folder for captures.

```sh
SCREENSHOTS=/tmp/a5os-site agent-playwright tests/site.py
```

Set `SHARD=1/3`, `2/3` and `3/3` in separate shells to split the checks.

## Change the content

| What                             | Where                          |
| -------------------------------- | ------------------------------ |
| Description and links            | `src/data/site.ts`             |
| Archive key fingerprint          | `src/data/release.ts`          |
| Shortcuts and their captures     | `src/data/shortcuts.ts`        |
| Apps                             | `src/data/apps.ts`             |
| Agent commands                   | `src/data/agents.ts`           |
| Install steps                    | `src/components/Install.astro` |
| Update channels and source links | `src/data/archive.ts`          |
| Colors and layout                | `src/styles/global.css`        |
| Opening and scroll effects       | `src/styles/motion.css`        |

Screenshots, wallpapers and icons come from the A5OS repository. Run
`make sources` there first to fetch the app icons. Then refresh them with a path
to your checkout.

```sh
pnpm sync ../../a5os
```

The first-boot screenshot comes from the full ISO test. To replace it, review
the capture for private information and pass it as the second argument. Without
that argument, the sync keeps the current capture.

```sh
pnpm sync ../../a5os /path/to/usb/run-1/welcome.png
```

Update the matching build number and test results in `src/components/Install.astro`
and `tests/site.py`. Private ISO builds stay out of the signed channel listings.

### After a release

1. Verify the signatures and checksums of the public downloads.
2. Add the verified download, signature and checksums to the installation section. Test the links and replace the preview status check.
3. Add the version to `sources` in `src/data/archive.ts`. Keep the older entries.
   They link the source code for software we distributed.
4. Build, test and publish.

The archive page reads the build in each channel from the signed metadata when
it loads. The builds in `archive.ts` are only a fallback.

## Publish

`scripts/deploy` builds the working tree, uploads it to the A5OS server as a new
version and switches to it in one step. It needs the `a5os-fsn1` SSH alias and
keeps the five newest versions.

```sh
scripts/deploy
SITE_URL=https://a5os.dev agent-playwright tests/site.py
scripts/deploy rollback   # return to the previous version
```

The server configuration is in [deploy/nginx.conf](deploy/nginx.conf), installed as
`/etc/nginx/sites-available/a5os-website`. Copy changes there by hand and run
`nginx -t` before reloading. The site has its own folder, `/srv/a5os-website`, and
its own certificate, `a5os.dev-website`, which Certbot renews.

On apt.a5os.dev, the separate `a5os-dev` configuration serves only the home page,
`/_astro/` and the icon from this site. Everything else there, and all of
`/srv/a5os`, belongs to the archive.

The pages load nothing from other domains and set no cookies. They store the
theme and number key choices in the browser.
