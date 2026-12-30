// Refresh the artwork from an A5OS checkout.
//
//   pnpm sync ../../a5os [path/to/run-1/welcome.png]
import { copyFile, mkdir, readFile, writeFile } from 'node:fs/promises';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { apps } from '../src/data/apps.ts';
import { shortcuts } from '../src/data/shortcuts.ts';

const source = resolve(process.argv[2] ?? '../../a5os');
const assets = resolve(import.meta.dirname, '../src/assets');
const site = resolve(import.meta.dirname, '../public');
const wallpapers = join(source, 'packages/a5os-desktop/usr/share/backgrounds/a5os');
const png = { compressionLevel: 9 };

for (const folder of ['wallpapers', 'desktop', 'apps', 'icons']) {
  await mkdir(join(assets, folder), { recursive: true });
}

for (const name of ['horizon-day', 'horizon-dusk', 'horizon-beacon-dusk']) {
  await sharp(join(wallpapers, `${name}.jpg`))
    .resize(2880)
    .jpeg({ quality: 90, mozjpeg: true })
    .toFile(join(assets, 'wallpapers', `${name}.jpg`));
}

for (const image of ['installer', ...shortcuts.map((shortcut) => shortcut.image)]) {
  await sharp(join(source, 'artwork/previews', `${image}.png`))
    .removeAlpha()
    .png(png)
    .toFile(join(assets, 'desktop', `${image}.png`));
}

// Keep the first boot of the tested ISO until a new full-ISO run supplies one.
if (process.argv[3]) {
  await sharp(process.argv[3])
    .removeAlpha()
    .png(png)
    .toFile(join(assets, 'desktop', 'first-boot.png'));
}

// Window captures include the outer shadow border. Trim it so the site can
// round the corners itself.
const border = 6;
for (const { image, capture, icon } of apps) {
  const input = sharp(join(source, capture));
  const { width, height } = await input.metadata();
  await input
    .removeAlpha()
    .extract({
      left: border,
      top: border,
      width: width - border * 2,
      height: height - border * 2,
    })
    .png(png)
    .toFile(join(assets, 'apps', `${image}.png`));
  await copyFile(join(source, icon), join(assets, 'icons', `${image}.svg`));
}

const mark = await readFile(join(wallpapers, 'wordmark.svg'), 'utf8');
await writeFile(join(assets, 'mark.svg'), mark);
await sharp(join(wallpapers, 'horizon-dusk.jpg'))
  .resize(1200, 630, { position: 'center' })
  .composite([
    {
      input: await sharp(Buffer.from(mark), { density: 288 }).resize({ width: 330 }).toBuffer(),
      left: 60,
      top: 60,
    },
  ])
  .jpeg({ quality: 86, mozjpeg: true })
  .toFile(join(site, 'social.jpg'));

console.log(`Synced from ${source}`);
