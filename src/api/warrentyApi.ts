import { apiClient } from '@/api/apiClient'
import type { PaginatedResponse } from '@/types/paginatedResponse'

export type WarrentyReportData = {
  partProvider: string
  purchaseDate: string
  issueDate: string
  issue: string
}

export type Warrenty = {
  _id?: string
  id?: string
  createdDate?: string
  jobNumber: number
  report: WarrentyReportData
}

export type CreateWarrenty = {
  jobNumber: number
  report: WarrentyReportData
}

export type UpdateWarrenty = {
  jobNumber?: number
  report?: Partial<WarrentyReportData>
}

export async function getWarranties(
  params: { page: number; pageSize: number },
  signal?: AbortSignal,
): Promise<PaginatedResponse<Warrenty>> {
  const { data } = await apiClient.get<PaginatedResponse<Warrenty>>('/warrenty', { params, signal })
  return data
}

export async function createWarrenty(payload: CreateWarrenty): Promise<Warrenty> {
  const { data } = await apiClient.post<Warrenty>('/warrenty', payload)
  return data
}

export async function updateWarrenty(
  warrentyId: string,
  payload: UpdateWarrenty,
): Promise<Warrenty> {
  const { data } = await apiClient.patch<Warrenty>(`/warrenty/${warrentyId}`, payload)
  return data
}

export async function getWarrentyReportPdf(): Promise<Blob> {
  const { data } = await apiClient.get<Blob>('/warrenty/report/pdf', {
    responseType: 'blob',
  })
  return data
}
