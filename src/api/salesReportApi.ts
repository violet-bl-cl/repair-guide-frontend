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

export type SalesReportData = {
  reportBy: string
  createdTime: string
  efpos: { amount: string }
  cash: { amount: string }
}

export type AddSalesReport = {
  report: SalesReportData
}

export type UpdateSalesReport = { report: Partial<SalesReportData> }

export type AverageSalePerWeek = {
  weekStart: string
  weekEnd: string
  totalAmount: string
  averageSale: string
  salesCount: number
}

export type TotalSalesPerYear = {
  year: number
  totalAmount: string
  salesCount: number
}

export type WeekdayPercentage = {
  day: string
  totalAmount: string
  salesCount: number
  percentage: number
}

export type WeekdayPercentages = {
  amount?: string
  Amount?: string
  highestSellingDay: WeekdayPercentage
  weekdays: WeekdayPercentage[]
}

export type BusyStatus = {
  status: string
  thresholdPercentage: number
  highestSellingDay: WeekdayPercentage
  totalAmount: string
}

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

export async function getAverageSalePerWeek(signal?: AbortSignal): Promise<AverageSalePerWeek[]> {
  const { data } = await apiClient.get<AverageSalePerWeek[]>('/sales/average-per-week', { signal })
  return data
}

export async function getTotalSalesPerYear(signal?: AbortSignal): Promise<TotalSalesPerYear[]> {
  const { data } = await apiClient.get<TotalSalesPerYear[]>('/sales/total-per-year', { signal })
  return data
}

export async function getWeekdayPercentages(signal?: AbortSignal): Promise<WeekdayPercentages> {
  const { data } = await apiClient.get<WeekdayPercentages>('/sales/weekday-percentages', { signal })
  return data
}

export async function getBusyStatus(signal?: AbortSignal): Promise<BusyStatus> {
  const { data } = await apiClient.get<BusyStatus>('/sales/busy-status', { signal })
  return data
}
