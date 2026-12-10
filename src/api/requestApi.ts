import { apiClient } from '@/api/apiClient'
import type {
  AddGeneralCustomer,
  GeneralCustomer,
  GeneralCustomerReport,
  UpdateGeneralCustomer,
} from '@/api/generalCustomerApi'
import type { PaginatedResponse } from '@/types/paginatedResponse'

export type RequestRecord = GeneralCustomer & {
  requestId?: number
  requestNumber?: number
  requestType?: string
}

export type AddRequest = AddGeneralCustomer & {
  requestType: string
  requestNumber?: number
}

export type UpdateRequest = UpdateGeneralCustomer & {
  requestType?: string
}

export async function getRequests(
  params: {
    page: number
    pageSize: number
    customerName?: string
    phoneNumber?: string
    phoneModel?: string
    requestNumber?: string
  },
  signal?: AbortSignal,
): Promise<PaginatedResponse<RequestRecord>> {
  const { data } = await apiClient.get<PaginatedResponse<RequestRecord>>('/request', {
    params,
    signal,
  })
  return data
}

export async function getCurrentRequestReport(signal?: AbortSignal): Promise<GeneralCustomerReport[]> {
  const { data } = await apiClient.get<GeneralCustomerReport[]>('/request/current-report', { signal })
  return data
}

export async function getCurrentWeeklyRequestReport(signal?: AbortSignal): Promise<GeneralCustomerReport[]> {
  const { data } = await apiClient.get<GeneralCustomerReport[]>('/request/current-week-report', { signal })
  return data
}

export async function addRequest(payload: AddRequest): Promise<RequestRecord> {
  const { data } = await apiClient.post<RequestRecord>('/request', payload)
  return data
}

export async function updateRequest(requestId: number, payload: UpdateRequest): Promise<RequestRecord> {
  const { data } = await apiClient.patch<RequestRecord>(`/request/${requestId}`, payload)
  return data
}

export async function removeRequest(requestId: number): Promise<void> {
  await apiClient.delete(`/request/${requestId}`)
}
