import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Lets a second dev server (e.g. e2e on :3100 against the local DB) run beside the usual one.
  distDir: process.env.NEXT_DIST_DIR || '.next',
  // Remotion packages use CommonJS internals that the Next.js App Router
  // bundler won't resolve correctly without explicit transpilation.
  transpilePackages: ['remotion', '@remotion/player'],
  // Shorts render with ffmpeg-static (resolved at runtime, so not traced) and burn captions in Montserrat Bold.
  // The routes that run the posting tick use it too: a YouTube upload grabs its thumbnail frame with ffmpeg.
  outputFileTracingIncludes: {
    '/api/admin/shorts/**': ['./node_modules/ffmpeg-static/ffmpeg', './assets/fonts/**'],
    '/api/admin/blitz/schedule': ['./node_modules/ffmpeg-static/ffmpeg'],
    // Ideas deck voiceover: every TTS take is trimmed and paced with ffmpeg.
    '/api/admin/blitz/voice-preview': ['./node_modules/ffmpeg-static/ffmpeg'],
    '/api/admin/auto-slideshow/**': ['./node_modules/ffmpeg-static/ffmpeg'],
    '/api/cron/**': ['./node_modules/ffmpeg-static/ffmpeg'],
    // Slide renders read the store badge SVGs from public/ at runtime.
    '/api/**': ['./public/images/store-badges/**'],
  },
  // Copy Viral runs on localhost only, but its dynamic paths make the tracer pull the whole project into these functions.
  outputFileTracingExcludes: {
    // Cuts Vercel Functions Storage (~45% per function). None of these are read at runtime on Vercel:
    // Prisma uses the native Postgres query engine, not the per-database WASM engines;
    // sharp uses native libvips on Linux, not the WASM fallback;
    // realtor audio is served from R2, the files are only traced because Remotion imports JSON next to them.
    '/**': [
      './node_modules/@prisma/client/runtime/*.wasm*',
      './node_modules/@prisma/client/runtime/query_engine_bg.*',
      './node_modules/@prisma/client/runtime/query_compiler_bg.*',
      './node_modules/@prisma/client/runtime/*.map',
      './node_modules/@img/sharp-wasm32/**',
      './public/realtor-videos/**',
      './public/realtor-test/**',
    ],
    '/api/admin/copy-viral/**': ['./public/**', './tools/**', './tests/**', './docs/**', './clone test/**', './tsconfig.tsbuildinfo'],
  },
  // OAuth discovery for the Claude connector (/api/mcp): the well-known documents are served by API routes.
  async rewrites() {
    return [
      { source: '/.well-known/oauth-authorization-server', destination: '/api/oauth/metadata' },
      { source: '/.well-known/oauth-authorization-server/:path*', destination: '/api/oauth/metadata' },
      { source: '/.well-known/oauth-protected-resource', destination: '/api/oauth/protected-resource' },
      { source: '/.well-known/oauth-protected-resource/:path*', destination: '/api/oauth/protected-resource' },
    ];
  },
  // Auto Slideshow is the site root; the realtor home is /real-estate. Old links keep working.
  async redirects() {
    return [
      { source: '/slideshow', destination: '/', permanent: true },
      // The old photo Studio was removed (2026-12-27). Its links and emails lead to the current product.
      { source: '/studio', destination: '/slideshow/login', permanent: false },
      { source: '/photos', destination: '/', permanent: false },
      // TikTok Shop is hidden, not deleted: its landing and sign-up pages are closed. Remove these two lines to reopen.
      { source: '/shop', destination: '/', permanent: false },
      { source: '/start/shop', destination: '/', permanent: false },
      // The blog lives on the guides hub, like /guides#blog; posts themselves are at /blog/<slug>.
      { source: '/blog', destination: '/guides#blog', permanent: false },
      { source: '/slideshow/pricing', destination: '/pricing', permanent: true },
      { source: '/slideshow/privacy', destination: '/privacy', permanent: true },
      { source: '/slideshow/terms', destination: '/terms', permanent: true },
      // Old home links carried the audience (?for=seller); the query string passes through.
      { source: '/', has: [{ type: 'query', key: 'for' }], destination: '/real-estate', permanent: true },
      // The realtor home had two URLs, merged into one (2026-12-30). Its MCP guide moved with it; its pricing is a section of the page.
      { source: '/real-estate/pricing', destination: '/real-estate#pricing', permanent: true },
      { source: '/TTZillow/pricing', destination: '/real-estate#pricing', permanent: true },
      { source: '/brand', destination: '/real-estate', permanent: true },
      { source: '/TTZillow/:path*', destination: '/real-estate/:path*', permanent: true },
    ];
  },
};

export default nextConfig;
