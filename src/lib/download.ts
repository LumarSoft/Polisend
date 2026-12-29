import { isAppleMobile, isInstalledApp } from './device'

/** Hands a downloaded file to the browser under the given name. */
export function saveBlob(blob: Blob, name: string): void {
  // The panel installed on an iPhone has no downloads: the file goes out through the phone's own Share sheet.
  if (isAppleMobile() && isInstalledApp()) void shareFile(blob, name)
  else downloadFile(blob, name)
}

async function shareFile(blob: Blob, name: string): Promise<void> {
  const files = [new File([blob], name, { type: blob.type })]
  try {
    if (!navigator.canShare?.({ files })) return downloadFile(blob, name)
    await navigator.share({ files })
  } catch (error) {
    // Closed without choosing where. Anything else (too long since the tap, for one) tries the usual way.
    if (error instanceof DOMException && error.name === 'AbortError') return
    downloadFile(blob, name)
  }
}

function downloadFile(blob: Blob, name: string): void {
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = name
  document.body.appendChild(link)
  link.click()
  link.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
