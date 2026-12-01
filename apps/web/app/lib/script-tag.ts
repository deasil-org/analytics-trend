// The script tag exactly as the install guide gives it, for the home page and
// Setup alike. The docs' script-tag test holds this file to the current
// release's file and hash, so a release that forgets it fails there rather
// than on a customer's site.
export const SCRIPT_SRC = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.9.0/dist/script.js";
export const SCRIPT_INTEGRITY =
    "sha384-IHJD1pTVx0egmy3kUmvYCynQK4QwU/095nmWv4UZrnroN07OF0hnlRNk2ITpEE74";

// With an endpoint, a self-hosted copy's own address: the script sends there
// rather than to analyticstrend.com.
export function scriptTag(writeKey: string, endpoint?: string | null): string {
    return `<script
  src="${SCRIPT_SRC}"
  integrity="${SCRIPT_INTEGRITY}"
  crossorigin="anonymous"
  data-write-key="${writeKey}"${
      endpoint
          ? `
  data-endpoint="${endpoint}"`
          : ""
  }
  defer
></script>`;
}
