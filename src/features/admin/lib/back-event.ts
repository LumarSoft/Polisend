/**
 * What the browser's Back and Forward are for the panel. Next goes to another screen as soon as it hears `popstate`, so
 * src/instrumentation-client.ts, which runs before Next, asks here first: `preventDefault` says the panel took care.
 */
export const BACK_EVENT = 'panel:back'
