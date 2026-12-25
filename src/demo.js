export function vista(g, w, h, t) {
  g.save();
  g.scale(w / 1280, h / 720);
  const grad = g.createLinearGradient(0, 0, 0, 720);
  ["#495690", "#cb8392", "#ffc28b", "#f98166", "#502f55"].forEach((c, i) =>
    grad.addColorStop(i / 4, c),
  );
  g.fillStyle = grad;
  g.fillRect(0, 0, 1280, 720);
  g.fillStyle = "#fff1be";
  g.shadowColor = "#fff1be";
  g.shadowBlur = 50;
  g.beginPath();
  g.arc(844, 285 + 2 * t, 82, 0, 7);
  g.fill();
  g.shadowBlur = 0;
  for (let j = 0; j < 40; j++) {
    g.fillStyle = "#ffe8cc26";
    g.fillRect(
      ((j * 371 + t * 6) % 1500) - 160,
      95 + ((j * 67) % 230),
      40 + ((j * 13) % 180),
      1 + (j % 4),
    );
  }
  ["#df8276", "#b36072", "#844867", "#51375a", "#2a2543", "#171a30"].forEach(
    (c, j) => {
      let ridge = (x) =>
        316 +
        j * 58 +
        Math.sin(x * 0.006 + j * 2) * 53 +
        Math.sin(x * 0.014 + j * 3) * 21 +
        Math.sin(x * 0.04) * 6 +
        Math.sin(x * 0.092) * 3 +
        Math.cos(x * 0.44) * 2;
      g.fillStyle = c;
      g.beginPath();
      g.moveTo(0, 720);
      for (let x = 0; x <= 1282; x += 2)
        g.lineTo(x, ridge(x + t * (j + 1) * 3));
      g.lineTo(1282, 720);
      g.fill();
      if (j >= 3)
        for (let a = 0; a < 1600; a += 5) {
          let x = a - t * (j + 1) * 3,
            y = ridge(a) + 8,
            s = (j - 2) * (7 + Math.sin(a * 8) * 6) * (j === 5 ? 3 : 1);
          g.beginPath();
          g.moveTo(x - s * 0.21, y);
          g.lineTo(x, y - s);
          g.lineTo(x + s * 0.21, y);
          g.fill();
        }
    },
  );
  g.strokeStyle = "#35273b";
  g.lineWidth = 3;
  for (let a = 0; a < 6; a++) {
    let x = 320 + a * 33 + t * 16,
      y = 190 + Math.sin(a * 9) * 21 - t * 3,
      b = 6 * Math.sin(t * 4 + a);
    g.beginPath();
    g.moveTo(x - 10, y - b);
    g.lineTo(x, y);
    g.lineTo(x + 10, y - b);
    g.stroke();
  }
  g.restore();
}
