// Static asset worker for the Ward 4 site.
// Serves the Godot web build. The wasm binary is stored gzipped
// (index.wasm.gz) because the raw file exceeds the per-file upload limit;
// it is decompressed on the fly here.
export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (url.pathname === '/index.wasm' || url.pathname.endsWith('/index.wasm')) {
      const gz = await env.ASSETS.fetch(new URL('/index.wasm.gz', url.origin));
      if (!gz.ok) return gz;
      const ds = new DecompressionStream('gzip');
      const stream = gz.body.pipeThrough(ds);
      return new Response(stream, {
        status: 200,
        headers: {
          'Content-Type': 'application/wasm',
          'Cache-Control': 'public, max-age=31536000, immutable',
        },
      });
    }
    return env.ASSETS.fetch(request);
  },
};
