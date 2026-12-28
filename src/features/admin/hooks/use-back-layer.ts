import { useEffect, useEffectEvent } from 'react'
import { panelHistory, type CloseLayer } from '../lib/panel-history'

/**
 * Back closes this while it is open, instead of leaving the screen (lib/panel-history.ts). Every dialog, drawer and side
 * panel has it: those of `panel-modal` and `useSharedDialog` already do.
 *
 * `ownStep: false` is for what the address names: `useAddressRecord` already gave it its step when it opened.
 */
export function useBackLayer(open: boolean, onClose: CloseLayer, { ownStep = true } = {}): void {
  const close = useEffectEvent(onClose)
  useEffect(() => {
    if (!open) return
    return panelHistory.addLayer(() => close(), ownStep)
  }, [open, ownStep])
}
