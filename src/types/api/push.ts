/** What a device is told about, chosen in the device itself (Mi cuenta › Avisos). */
export interface PushChoices {
  matters: boolean
  chats: boolean
  tasks: boolean
  /** Quiet while the number is closed; nothing is kept for later. */
  businessHoursOnly: boolean
  /** Only the matters and chats of this number; null = every number the account sees, once `numberChosen`. */
  phoneNumberId: number | null
  /** Whether the person chose the number. Until then: a SuperAdmin's office line, everything an Admin sees. */
  numberChosen: boolean
}

export interface PushDevice extends PushChoices {
  id: number
  label: string | null
}

export interface SavePushDeviceRequest extends PushChoices {
  endpoint: string
  p256dh: string
  auth: string
  label: string
}

export interface PushConfigResponse {
  /** Null = the platform has the notices off. */
  publicKey: string | null
}

export interface PushVisitResponse {
  /** Null = the notices are off in this device. */
  device: PushDevice | null
}

export interface PushTestResponse {
  /** `gone`: the browser dropped the subscription, the notices have to be turned on again. */
  outcome: 'sent' | 'gone' | 'failed'
}
