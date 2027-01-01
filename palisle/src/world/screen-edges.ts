import type { Shade } from './stage';

/**
 * The mean colour of the top and the bottom row of what was just drawn. Read straight back: two rows, seldom.
 * Reading through a buffer and a fence came right before an iPad lost its 3D context (A13, Safari 27).
 */
export function screenEdges(gl: WebGL2RenderingContext): readonly [Shade, Shade] {
  const width = gl.drawingBufferWidth, pixels = new Uint8Array(width * 4);
  const row = (y: number): Shade => {
    gl.readPixels(0, y, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, pixels);
    const sum: [number, number, number] = [0, 0, 0];
    for (let i = 0; i < pixels.length; i += 4) for (const c of [0, 1, 2] as const) sum[c] += pixels[i + c]! / width;
    return sum;
  };
  return [row(gl.drawingBufferHeight - 1), row(0)];
}
