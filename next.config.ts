import path from "node:path";
import { fileURLToPath } from "node:url";
import type { NextConfig } from "next";

// Turbopack infers the workspace root from the nearest lockfile, which finds an
// unrelated package-lock.json further up this machine's directory tree. Pin it
// to this repo — the frontend is a standalone project, not part of a workspace.
const projectRoot = path.dirname(fileURLToPath(import.meta.url));

const nextConfig: NextConfig = {
  turbopack: {
    root: projectRoot,
  },
};

export default nextConfig;
