const adminPath = '/guardmech/admin'

// The mount path (GUARDMECH_MOUNT_PATH) is only known at runtime, so it is taken from the URL of
// this script: <mount>/guardmech/admin/js/*.js when built, <mount>/guardmech/admin/src/* in development.
const scriptPath = new URL(import.meta.url).pathname
const mountPath = scriptPath.substring(0, scriptPath.indexOf(`${adminPath}/`))

/** Base of the pages, for vue-router. */
export const adminBase = mountPath + adminPath

/** Base of the API, for axios. Requests are written as `/api/...`. */
export const apiBase = `${mountPath}/guardmech`
