import { defineConfig, loadEnv, type Plugin } from "vite";
import react from "@vitejs/plugin-react-swc";
import path from "path";

const isGitHubPages = process.env.GITHUB_PAGES === "true";

/**
 * Content-Security-Policy for the React app, injected only into production builds
 * (the dev server needs inline scripts for HMR). Shipping it as a <meta> tag means
 * it also protects static hosts such as GitHub Pages that cannot set headers.
 * The self-contained games under public/ are separate pages and are not affected.
 */
export const buildCsp = (supabaseUrl?: string) => {
  const supabase: string[] = [];
  if (supabaseUrl) {
    const u = new URL(supabaseUrl);
    supabase.push(u.origin, `wss://${u.host}`);
  }
  return [
    "default-src 'self'",
    "script-src 'self'",
    "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
    "font-src 'self' data: https://fonts.gstatic.com",
    "img-src 'self' data: blob: https:",
    "media-src 'self' blob: https://cdn.pixabay.com https://api.telegram.org",
    ["connect-src 'self' https://yukeshworks.github.io https://your-profile-showcase.vercel.app https://api.telegram.org", ...supabase].join(" "),
    "worker-src 'self' blob:",
    "frame-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "upgrade-insecure-requests",
  ].join("; ");
};

const cspPlugin = (supabaseUrl?: string): Plugin => ({
  name: "inject-csp",
  apply: "build",
  transformIndexHtml: () => [
    { tag: "meta", attrs: { "http-equiv": "Content-Security-Policy", content: buildCsp(supabaseUrl) }, injectTo: "head-prepend" },
  ],
});

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), "VITE_");
  return {
    // GitHub Pages project sites are served beneath /<repository>/.
    // Keep the normal root base for Vercel/local previews.
    base: isGitHubPages ? "/yukesh-works/" : "/",
    server: {
      host: "::",
      port: 8080,
      hmr: { overlay: false },
    },
    plugins: [react(), cspPlugin(env.VITE_SUPABASE_URL)],
    resolve: {
      alias: { "@": path.resolve(__dirname, "./src") },
    },
  };
});
