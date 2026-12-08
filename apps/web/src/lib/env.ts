/** Which build this is.
 *  server: the full app with the Kinor server.
 *  site:   the static website build (GitHub Pages): device-only data, installable, microphone allowed.
 *  local without site: the single-file copy or the sandboxed preview, where the microphone is refused. */
export const SITE = __KINOR_SITE__;
export const MIC_OK = __KINOR_MODE__ === 'server' || SITE;
