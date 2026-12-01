// The site the docs' header and footer link back to. A local copy can point
// them at the local site with VITE_SITE_URL, so someone reviewing it does not
// land on the live site without noticing; a build without it, as every
// deployed one is, links analyticstrend.com.
export const SITE_URL: string = import.meta.env?.VITE_SITE_URL ?? "https://analyticstrend.com";
