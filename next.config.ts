import type { NextConfig } from 'next';

// Sub-path the app is served under (e.g. `/four-banners` behind a shared proxy). Build-time: it is
// baked into the bundle, and `app/_client/api.ts` prefixes its calls with it. Empty means the root.
const basePath = process.env.NEXT_PUBLIC_BASE_PATH || undefined;

const nextConfig: NextConfig = {
  basePath,
  // Self-contained server bundle for the Docker image only: `next start` needs the normal output.
  output: process.env.DOCKER_BUILD ? 'standalone' : undefined,
  // Stop `next dev` from writing an untracked AGENTS.md into the repo root.
  agentRules: false,
};

export default nextConfig;
