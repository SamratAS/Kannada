'use strict';
const path = require('node:path'),
  fs = require('node:fs');
const { createCanvas, GlobalFonts } = require('@napi-rs/canvas');
const draw = require('../card.js'),
  words = require('../words.js'),
  plan = require('../plan.js');
for (const name of fs.readdirSync(path.join(__dirname, '../fonts')).filter((n) => n.endsWith('.ttf'))) {
  if (!GlobalFonts.registerFromPath(path.join(__dirname, '../fonts', name)))
    throw new Error('Cannot register font ' + name);
}
function render(day) {
  if (!Number.isInteger(day) || day < 1 || day > words.length) throw new Error('Invalid lesson');
  const canvas = createCanvas(1080, 1350);
  draw(canvas, words[day - 1], day, plan.pretty(day));
  return canvas.toBuffer('image/jpeg', 94);
}
if (require.main === module) {
  const day = Number(process.argv[2] || plan.current());
  fs.writeFileSync('post.jpg', render(day));
  fs.writeFileSync('caption.txt', plan.caption(words[day - 1], day) + '\n');
  console.log('Rendered Day ' + day + ' (' + plan.pretty(day) + ') at 1080 x 1350.');
}
module.exports = render;
