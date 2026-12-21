// The script tag exactly as the install guide gives it, for the home page and
// Setup alike. The docs' script-tag test holds this file to the current
// release's file and hash, so a release that forgets it fails there rather
// than on a customer's site.
export const SCRIPT_SRC = "https://cdn.jsdelivr.net/npm/@analyticstrend/web@0.10.0/dist/script.js";
export const SCRIPT_INTEGRITY =
    "sha384-5QS+miBy7721HtPI3ukijwJsNF84f2N+wFIS2TOgLSsV5l8d45RKicW1EHqDFp4i";

// With an endpoint, a self-hosted copy's own address: the script sends there
// rather than to analyticstrend.com. With storage, the project's Storage
// setting is on, and the script keeps a random ID in the browser.
export function scriptTag(writeKey: string, endpoint?: string | null, storage = false): string {
    return `<script
  src="${SCRIPT_SRC}"
  integrity="${SCRIPT_INTEGRITY}"
  crossorigin="anonymous"
  data-write-key="${writeKey}"${
      endpoint
          ? `
  data-endpoint="${endpoint}"`
          : ""
  }${
      storage
          ? `
  data-storage="on"`
          : ""
  }
  defer
></script>`;
}
