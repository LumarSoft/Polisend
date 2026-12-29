/** The device the page is on. Only for the browser: call them after mounting. */

export function isAppleMobile(): boolean {
  // An iPad says it is a Mac; no Mac has a touch screen.
  return (
    /iPhone|iPad|iPod/.test(navigator.userAgent) || (/Mac/.test(navigator.userAgent) && navigator.maxTouchPoints > 1)
  )
}

/** Opened from its icon, as an app of its own, instead of in a browser's tab. */
export function isInstalledApp(): boolean {
  const appleFlag = (navigator as Navigator & { standalone?: boolean }).standalone
  return appleFlag === true || window.matchMedia('(display-mode: standalone)').matches
}

/** What its owner calls it. */
export function deviceName(): string {
  const { userAgent } = navigator
  if (/iPhone/.test(userAgent)) return 'iPhone'
  if (isAppleMobile()) return 'iPad'
  if (/Android/.test(userAgent)) return 'Android'
  if (/Windows/.test(userAgent)) return 'Windows'
  if (/Mac/.test(userAgent)) return 'Mac'
  return 'Otro dispositivo'
}
