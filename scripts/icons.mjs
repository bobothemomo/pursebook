// Renders art/*.svg to the web icons and the Android launcher icons.
import fs from 'node:fs';
import sharp from 'sharp';

const res = 'android/app/src/main/res';
const densities = { mdpi: 1, hdpi: 1.5, xhdpi: 2, xxhdpi: 3, xxxhdpi: 4 };
const render = (name, size, file) => sharp(fs.readFileSync(`art/${name}.svg`), { density: 600 }).resize(size, size).png().toFile(file);

const jobs = [render('icon', 512, 'public/app-icon.png'), render('icon', 64, 'public/favicon.png')];
for (const [name, scale] of Object.entries(densities)) {
  const folder = `${res}/mipmap-${name}`;
  jobs.push(
    render('icon', 48 * scale, `${folder}/ic_launcher.png`),
    render('icon', 48 * scale, `${folder}/ic_launcher_round.png`),
    // An adaptive icon layer is 108dp, the launcher shows the middle 72dp
    render('icon-foreground', 108 * scale, `${folder}/ic_launcher_foreground.png`),
    render('icon-monochrome', 108 * scale, `${folder}/ic_launcher_monochrome.png`),
  );
}
await Promise.all(jobs);
console.log(`${jobs.length} icons written`);
