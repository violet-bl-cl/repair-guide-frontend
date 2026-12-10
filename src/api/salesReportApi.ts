import { apiClient } from '@/api/apiClient'
import type { PaginatedResponse } from '@/types/paginatedResponse'

export type SalesReport = {
  id?: number
  salesId?: number
  report: SalesReportDetails
}

export type SalesReportDetails = {
  reportBy: string
  createdTime: string
  editTime: string
  efpos: { amount: string }
  cash: { amount: string }
  total: { amount: string }
}

export type AddSalesReport = {
  report: SalesReportDetails
}

export type UpdateSalesReport = { report: Partial<SalesReportDetails> }

export async function getSalesReports(params: {
  page: number
  pageSize: number
}, signal?: AbortSignal): Promise<PaginatedResponse<SalesReport>> {
  const { data } = await apiClient.get<PaginatedResponse<SalesReport>>('/sales', {
    params,
    signal,
  })
  return data
}

export async function addSalesReport(payload: AddSalesReport): Promise<SalesReport> {
  const { data } = await apiClient.post<SalesReport>('/sales', payload)
  return data
}

export async function updateSalesReport(
  salesId: number,
  payload: UpdateSalesReport,
): Promise<SalesReport> {
  const { data } = await apiClient.patch<SalesReport>(`/sales/${salesId}`, payload)
  return data
}

export async function removeSalesReport(salesId: number): Promise<void> {
  await apiClient.delete(`/sales/${salesId}`)
}
