import { apiClient } from '@/api/apiClient'

export type EmailSettings = {
  primaryEmail: string | null
}

export async function getEmailSettings(): Promise<EmailSettings> {
  const { data } = await apiClient.get<EmailSettings>('/email/settings')
  return data
}

export async function updatePrimaryEmail(primaryEmail: string): Promise<EmailSettings> {
  const { data } = await apiClient.patch<EmailSettings>('/email/settings', { primaryEmail })
  return data
}

export async function sendSalesReport(salesId: number): Promise<void> {
  await apiClient.post(`/email/sales/${salesId}/report`)
}
