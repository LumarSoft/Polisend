import { apiRequest } from '@/lib/api-client'
import type {
  PushConfigResponse,
  PushDevice,
  PushTestResponse,
  PushVisitResponse,
  SavePushDeviceRequest,
} from '@/types/api/push'

/** The panel's notices on this phone or computer. A device is named by the address its browser gave it. */
export const pushService = {
  config: (token: string): Promise<PushConfigResponse> =>
    apiRequest<PushConfigResponse>('/admin/push/config', { token }),

  save: (token: string, data: SavePushDeviceRequest): Promise<PushDevice> =>
    apiRequest<PushDevice>('/admin/push/device', { method: 'PUT', token, body: data }),

  /** The panel was opened here: keeps the notices going and answers what the device chose. */
  visit: (token: string, endpoint: string): Promise<PushVisitResponse> =>
    apiRequest<PushVisitResponse>('/admin/push/device/visit', { method: 'POST', token, body: { endpoint } }),

  remove: (token: string, endpoint: string): Promise<{ removed: boolean }> =>
    apiRequest<{ removed: boolean }>('/admin/push/device/remove', { method: 'POST', token, body: { endpoint } }),

  test: (token: string, endpoint: string): Promise<PushTestResponse> =>
    apiRequest<PushTestResponse>('/admin/push/device/test', { method: 'POST', token, body: { endpoint } }),
}
