import type { Shade } from './stage';

/** Sample the top and bottom rows after rendering without blocking on the GPU. */
export function screenEdges(gl: WebGL2RenderingContext) {
  let pending: { buffer: WebGLBuffer; fence: WebGLSync; width: number } | undefined;

  function discard(): void {
    if (!pending) return;
    const { buffer, fence } = pending;
    pending = undefined;
    gl.deleteSync(fence);
    gl.deleteBuffer(buffer);
  }

  return {
    discard,
    start(): boolean {
      if (pending || gl.isContextLost()) return false;
      const width = gl.drawingBufferWidth, height = gl.drawingBufferHeight;
      if (!width || !height) return false;
      const buffer = gl.createBuffer();
      if (!buffer) return false;
      const stride = width * 4;
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.bufferData(gl.PIXEL_PACK_BUFFER, stride * 2, gl.STREAM_READ);
      gl.readPixels(0, height - 1, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, 0);
      gl.readPixels(0, 0, width, 1, gl.RGBA, gl.UNSIGNED_BYTE, stride);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      const fence = gl.fenceSync(gl.SYNC_GPU_COMMANDS_COMPLETE, 0);
      if (!fence) { gl.deleteBuffer(buffer); return false; }
      pending = { buffer, fence, width };
      gl.flush();
      return true;
    },
    poll(): readonly [Shade, Shade] | undefined {
      if (!pending) return;
      if (gl.isContextLost()) { discard(); return; }
      const { buffer, fence, width } = pending;
      const state = gl.clientWaitSync(fence, 0, 0);
      if (state === gl.TIMEOUT_EXPIRED) return;
      if (state === gl.WAIT_FAILED) { discard(); return; }
      const stride = width * 4, pixels = new Uint8Array(stride * 2);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, buffer);
      gl.getBufferSubData(gl.PIXEL_PACK_BUFFER, 0, pixels);
      gl.bindBuffer(gl.PIXEL_PACK_BUFFER, null);
      discard();
      const average = (offset: number): Shade => {
        let red = 0, green = 0, blue = 0;
        for (let i = offset; i < offset + stride; i += 4) {
          red += pixels[i]!; green += pixels[i + 1]!; blue += pixels[i + 2]!;
        }
        return [red / width, green / width, blue / width];
      };
      return [average(0), average(stride)];
    },
  };
}
