import { apiClient } from '@/api/apiClient'
import type { PaginatedResponse } from '@/types/paginatedResponse'

export type PaymentHistory = {
  deposit: number
  payedDate?: string
}

export type ContactHistory = {
  notes: string
  contactDate?: string
}

export type AdditionalDevice = {
  deviceType: string
  deviceModel: string
  brand: string
  issues: string
  pickedDates?: string
  amount: number
}

export type GeneralCustomerReport = {
  issues: string
  total: number
}

export type DeviceDropdownOptions = {
  deviceModels: string[]
  deviceNames: string[]
}

export type PopularModelReport = {
  deviceModel: string
  deviceType: string
  retailPrice: string | number
  repairCounts: number
  popular: boolean
}

export type PopularModelsResponse = {
  report: PopularModelReport[]
  total: number
  page: number
  pageSize: number
}

export type GeneralCustomer = {
  _id?: string
  id?: number
  generalId?: number
  jobNumber?: number
  createdDate?: string
  createdTime?: string
  completed?: boolean
  isFullyPaid?: boolean
  remainingPayment?: number
  serviceCharge: number
  customer: {
    customerName: string
    phoneNumber: string
    deviceType: string
    deviceModel: string
    deviceName: string
    brand: string
    issues?: string
    createdTime?: string
    pickedDates?: string
    pickedUp?: boolean
    warrentyActive?: boolean
    completed?: boolean
    isFullyPaid?: boolean
    remainingPayment?: number
    paymentHistories?: PaymentHistory[]
    additionalDevices?: AdditionalDevice[]
  }
  contactHistories?: ContactHistory[]
}

export type AddGeneralCustomer = Omit<GeneralCustomer, 'id' | 'generalId'> & {
  customer: GeneralCustomer['customer'] & { issues: string }
}

export type UpdateGeneralCustomer = {
  customer?: Partial<GeneralCustomer['customer']>
  serviceCharge?: number
  contactHistories?: ContactHistory[]
}

export async function getGeneralCustomers(
  params: {
    page: number
    pageSize: number
    customerName?: string
    phoneNumber?: string
    phoneModel?: string
    jobNumber?: string
  },
  signal?: AbortSignal,
): Promise<PaginatedResponse<GeneralCustomer>> {
  const { data } = await apiClient.get<PaginatedResponse<GeneralCustomer>>('/generalCustomer', {
    params,
    signal,
  })
  return data
}

export async function getDeviceDropdownOptions(): Promise<DeviceDropdownOptions> {
  const { data } = await apiClient.get<DeviceDropdownOptions>('/generalCustomer/device-models')
  return {
    deviceModels: Array.isArray(data.deviceModels) ? data.deviceModels : [],
    deviceNames: Array.isArray(data.deviceNames) ? data.deviceNames : [],
  }
}

export async function getCurrentGeneralReport(
  signal?: AbortSignal,
): Promise<GeneralCustomerReport[]> {
  const { data } = await apiClient.get<GeneralCustomerReport[]>('/generalCustomer/current-report', {
    signal,
  })
  return data
}

export async function getCurrentWeeklyGeneralReport(
  signal?: AbortSignal,
): Promise<GeneralCustomerReport[]> {
  const { data } = await apiClient.get<GeneralCustomerReport[]>(
    '/generalCustomer/current-week-report',
    { signal },
  )
  return data
}

export async function getPopularModelsReport(
  params: { page: number; pageSize: number },
  signal?: AbortSignal,
): Promise<PopularModelsResponse> {
  const { data } = await apiClient.get<PopularModelsResponse>('/generalCustomer/popular-models', {
    params,
    signal,
  })
  return data
}

export async function addGeneralCustomer(payload: AddGeneralCustomer): Promise<GeneralCustomer> {
  const { data } = await apiClient.post<GeneralCustomer>('/generalCustomer', payload)
  return data
}

export async function updateGeneralCustomer(
  generalId: number,
  payload: UpdateGeneralCustomer,
): Promise<GeneralCustomer> {
  const { data } = await apiClient.patch<GeneralCustomer>(`/generalCustomer/${generalId}`, payload)
  return data
}

export async function removeGeneralCustomer(generalId: number): Promise<void> {
  await apiClient.delete(`/generalCustomer/${generalId}`)
}
