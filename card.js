// The browser and the scheduled job draw from this same renderer.
function drawKannadaCard(canvas, row, day, date, story = false, classic = false) {
  const H = story ? 1920 : 1350,
    W = 1080,
    pi = Math.PI;
  canvas.width = W;
  canvas.height = H;
  const c = canvas.getContext('2d');
  const [type, word, roman, english, example, , exampleEn] = row;
  const command = type === 'Command';
  const [base, edge, light] = command
    ? ['#333796', '#202371', '#727be0']
    : [
        ['#6c399d', '#402375', '#ab73cf'],
        ['#12635c', '#06403f', '#43a693'],
        ['#994538', '#753031', '#ce7161'],
      ][(day - 1) % 3];
  const latin = '"DM Sans", sans-serif',
    kn = '"Noto Sans Kannada", "Nirmala UI", sans-serif';
  const gold = '#ffcf70',
    cream = '#fff9e9',
    coral = '#ff967e',
    pink = '#f5b5ba',
    mint = '#7bd0c0';
  const circle = (x, y, r, color) => {
    c.beginPath();
    c.arc(x, y, r, 0, 2 * pi);
    c.fillStyle = color;
    c.fill();
  };
  function drawText(str, y, size, weight, color, family = latin, width = 895, x = 540) {
    c.font = weight + ' ' + size + 'px ' + family;
    const length = c.measureText(str).width;
    if (length > width)
      c.font = weight + ' ' + Math.max(12, Math.floor((size * width) / length)) + 'px ' + family;
    c.textBaseline = 'alphabetic';
    c.fillStyle = color;
    c.textAlign = 'center';
    c.fillText(str, x, y, width);
  }
  function line(x, y, x2, y2, color, w = 2) {
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(x2, y2);
    c.strokeStyle = color;
    c.lineWidth = w;
    c.stroke();
  }
  function spark(x, y, r, col) {
    c.save();
    c.translate(x, y);
    c.beginPath();
    c.moveTo(0, -r);
    for (const [a, b] of [
      [r, 0],
      [0, r],
      [-r, 0],
      [0, -r],
    ])
      c.quadraticCurveTo(0, 0, a, b);
    c.closePath();
    c.fillStyle = col;
    c.fill();
    c.restore();
  }
  function petal(from, to, w, color) {
    c.beginPath();
    c.moveTo(0, -from);
    const mid = from + (to - from) * 0.54;
    c.bezierCurveTo(-w, -mid, -w, -(to - 14), 0, -to);
    c.bezierCurveTo(w, -(to - 14), w, -mid, 0, -from);
    c.fillStyle = color;
    c.fill();
  }
  function ring(count, offset, step) {
    c.save();
    c.rotate(offset);
    for (let i = 0; i < count; i++) {
      step(i);
      c.rotate((2 * pi) / count);
    }
    c.restore();
  }
  function flower(x, y, size, angle) {
    c.save();
    c.translate(x, y);
    c.scale(size / 250, size / 250);
    c.rotate(angle);
    ring(16, 0, (i) => {
      petal(125, 234, 29, i % 2 ? coral : gold);
      petal(143, 211, 13, i % 2 ? pink : '#ff9e43');
      line(0, -147, 0, -197, edge, 3);
      circle(0, -244, 5, cream);
    });
    ring(16, pi / 16, (i) => {
      petal(115, 198, 14, i % 2 ? mint : light);
      circle(0, -213, 4, gold);
    });
    circle(0, 0, 142, edge);
    ring(28, 0, () => circle(0, -133, 5, cream));
    ring(12, pi / 12, (i) => {
      petal(30, 118, 30, i % 2 ? pink : cream);
      petal(31, 96, 14, coral);
    });
    circle(0, 0, 45, gold);
    circle(0, 0, 32, edge);
    ring(8, 0, () => circle(0, -23, 5, cream));
    circle(0, 0, 11, coral);
    c.restore();
  }
  function foliage(x, y, ang) {
    c.save();
    c.translate(x, y);
    c.rotate(ang);
    c.scale(0.83, 0.87);
    c.beginPath();
    c.moveTo(0, 0);
    c.quadraticCurveTo(71, -23, 202, -14);
    c.strokeStyle = mint;
    c.lineWidth = 4;
    c.stroke();
    for (let j = 0; j < 4; j++) {
      for (let k of [-1, 1]) {
        c.save();
        c.translate(j * 40 + 12, -Math.min(j * 6, 14));
        c.scale(1, k);
        c.rotate(0.65 + j * 0.09);
        petal(0, 73 - j * 8, 20 - j * 2, j % 2 === 0 ? mint : light);
        c.restore();
      }
    }
    circle(206, -14, 10, coral);
    c.restore();
  }
  if (classic) {
    c.fillStyle = command ? '#185FA5' : ['#534AB7', '#0F6E56', '#993C1D'][(day - 1) % 3];
    c.fillRect(0, 0, W, H);
    drawText(
      command ? 'Kannada command of the day' : 'Kannada word of the day',
      story ? 260 : 115,
      44,
      400,
      '#fff',
    );
    drawText('Day ' + day + ' / 365  ·  ' + date, story ? 340 : 190, 34, 400, '#fff');
    const o = story ? 280 : 0;
    drawText(word, o + 465, 180, 700, '#fff', kn);
    drawText(roman, o + 585, 65, 400, '#fff');
    line(480, o + 660, 600, o + 660, '#ffffff88', 6);
    drawText(english, o + 805, 88, 700, '#fff');
    if (example) drawText(example, o + 1020, 50, 400, '#fff', kn);
    drawText('#LearnKannada', H - (story ? 285 : 99), 36, 400, '#fff');
    return;
  }
  const gradient = c.createLinearGradient(0, 0, W, H);
  gradient.addColorStop(0, edge);
  gradient.addColorStop(0.48, base);
  gradient.addColorStop(1, edge);
  c.fillStyle = gradient;
  c.fillRect(0, 0, W, H);
  for (let j = 0; j < 2; j++) {
    c.save();
    if (j) {
      c.translate(W, H);
      c.rotate(pi);
    }
    foliage(135, 48, 0.2);
    foliage(59, 117, 1.22);
    flower(31, 20, 240, 0.1);
    foliage(W - 112, 62, pi - 0.23);
    flower(W + 17, -6, 178, -0.12);
    for (const [x, y, r] of [
      [213, 177, 13],
      [932, 161, 11],
      [868, 258, 17],
      [64, 443, 9],
      [997, 525, 15],
      [137, 340, 7],
    ])
      spark(x, y, r, gold);
    c.restore();
  }
  const dy = story ? 278 : 0;
  const header = dy + 145;
  drawText('DAY ' + day + '   /   365', header, 38, 700, gold, latin, 430);
  drawText(
    command ? 'Kannada command of the day' : 'Kannada word of the day',
    header + 79,
    42,
    400,
    cream,
    latin,
    690,
  );
  const shift = example ? 0 : 95;
  drawText(word, dy + shift + 481, 158, 700, cream, kn, 843);
  drawText(roman, dy + shift + 634, 61, 400, '#ebe8ff', latin, 835);
  line(372, dy + shift + 698, 496, dy + shift + 698, '#ffda8b98', 2);
  line(584, dy + shift + 698, 708, dy + shift + 698, '#ffda8b98', 2);
  spark(540, dy + shift + 698, 23, gold);
  circle(510, dy + shift + 698, 4, gold);
  circle(570, dy + shift + 698, 4, gold);
  drawText(english, dy + shift + 835, 105, 700, gold, latin, 875);
  if (example) {
    drawText(example, dy + 1003, 55, 400, cream, kn, 860);
    drawText(exampleEn, dy + 1075, 44, 400, '#e6e6ff', latin, 831);
  }
  drawText(date + '    ·    #LearnKannada', dy + 1210, 34, 400, cream, latin, 540);
}
if (typeof module !== 'undefined') module.exports = drawKannadaCard;
