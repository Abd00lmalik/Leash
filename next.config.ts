import fs from "node:fs";
import type { NextConfig } from "next";

// z.ai sandbox note: the workspace may contain an `upload` symlink that points
// outside the project root; Turbopack's root validation rejects the CSS loader
// path resolved through it. When such a symlink is present, widen turbopack's
// root so the Tailwind CSS loader still resolves. Normal checkouts (no
// symlink) keep the default behavior.
const uploadIsSymlink = (() => {
  try {
    return fs.lstatSync("upload").isSymbolicLink();
  } catch {
    return false;
  }
})();

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  turbopack: {
    ...(uploadIsSymlink ? { root: "/" } : {}),
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
