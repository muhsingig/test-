/** Starts the graphics driver off the main thread, then says so. */
const gl = new OffscreenCanvas(1, 1).getContext('webgl2', { powerPreference: 'high-performance' });
if (gl) { gl.clear(gl.COLOR_BUFFER_BIT); gl.finish(); }
postMessage(!!gl);
