/** @type {import('next').NextConfig} */
export default {
  serverExternalPackages: ["@electric-sql/pglite", "postgres", "web-push"],
  devIndicators: false,
  poweredByHeader: false,
  // "next build" uses its own folder when asked, so it can run beside "next dev".
  distDir: process.env.NEXT_DIST || ".next",
};
