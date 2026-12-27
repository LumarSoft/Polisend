'use client'

import { useCallback, useState, type ComponentProps } from 'react'
import { cn } from '@/lib/utils'

interface FadeImageProps extends ComponentProps<'img'> {
  alt: string
  /** Only until it loads: the room it keeps when nothing else gives it a size. */
  loadingClassName?: string
}

/**
 * A photo that fades in once it has loaded instead of being painted in strips; one the browser already has shows at
 * once. For the API's files (signed links that expire) and local previews, which next/image cannot optimize.
 */
export function FadeImage({ alt, className, loadingClassName, ...props }: FadeImageProps) {
  // Never back to false: a chat's poll may bring a new link to the same photo.
  const [ready, setReady] = useState(false)
  const showIfLoaded = useCallback((image: HTMLImageElement | null) => {
    if (image?.complete) setReady(true)
  }, [])
  const show = () => setReady(true)

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      {...props}
      ref={showIfLoaded}
      alt={alt}
      onLoad={show}
      // Its alt text says what could not be loaded.
      onError={show}
      className={cn(
        'transition-opacity duration-200 ease-out motion-reduce:transition-none',
        className,
        !ready && ['opacity-0', loadingClassName],
      )}
    />
  )
}
