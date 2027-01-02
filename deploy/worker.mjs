// Static asset worker for the Ward 4 site. It serves the Vite build output only.
export default {
  async fetch(request, env) {
    return env.ASSETS.fetch(request);
  },
};
