// Lines on the map: fewer points, and small files. src/globe/lines.ts reads what pack() writes.

const RAD = Math.PI / 180;

/** Drops points that move the line by less than `tolerance` degrees (Douglas and Peucker). */
export function simplify(line, tolerance) {
  const keep = new Uint8Array(line.length);
  keep[0] = keep[line.length - 1] = 1;
  const work = [[0, line.length - 1]];
  while (work.length) {
    const [a, b] = work.pop();
    const wide = Math.cos(line[a][1] * RAD);
    const [ax, ay] = [line[a][0] * wide, line[a][1]];
    const [dx, dy] = [line[b][0] * wide - ax, line[b][1] - ay];
    const long = dx * dx + dy * dy;
    let far = tolerance;
    let at = -1;
    for (let i = a + 1; i < b; i++) {
      const [px, py] = [line[i][0] * wide - ax, line[i][1] - ay];
      const t = long ? Math.max(0, Math.min(1, (px * dx + py * dy) / long)) : 0;
      const away = Math.hypot(px - t * dx, py - t * dy);
      if (away > far) [far, at] = [away, i];
    }
    if (at !== -1) {
      keep[at] = 1;
      work.push([a, at], [at, b]);
    }
  }
  return line.filter((_, i) => keep[i]);
}

/** Lines as variable-length whole numbers: point count, then the step from the point before, in thousandths of a degree. */
export function pack(lines) {
  const bytes = [];
  const put = (n) => {
    for (; n > 127; n = Math.floor(n / 128)) bytes.push((n % 128) | 128);
    bytes.push(n);
  };
  const signed = (n) => put(n < 0 ? -2 * n - 1 : 2 * n);
  let [x, y] = [0, 0];
  for (const line of lines) {
    put(line.length);
    for (const [lon, lat] of line) {
      const [px, py] = [Math.round(lon * 1000), Math.round(lat * 1000)];
      signed(px - x);
      signed(py - y);
      [x, y] = [px, py];
    }
  }
  return Buffer.from(bytes);
}
