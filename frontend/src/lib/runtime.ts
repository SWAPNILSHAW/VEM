const hostname = typeof window !== "undefined" ? window.location.hostname.toLowerCase() : "";

export const isGithubPagesHost =
  hostname === "github.io" || hostname.endsWith(".github.io");

export const isDemoMode =
  import.meta.env.VITE_DEMO_MODE === "true" || isGithubPagesHost;

export const usesHashRouter =
  import.meta.env.VITE_ROUTER_MODE === "hash" || isGithubPagesHost;
