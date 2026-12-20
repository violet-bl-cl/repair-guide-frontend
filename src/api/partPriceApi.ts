import type { PaginatedResponse } from '@/types/paginatedResponse'
import type { PartsQuery } from '@/types/partsQuery'
import type { PartsSearchQuery } from '@/types/partsSearchQuery'
import axios from 'axios'
import { apiClient } from './apiClient'

export type PriceResult = {
  url: string
  title: string | null
  price: number | null
  currency: string | null
  found: boolean
}

export type ScrapedPart = {
  partName: string
  retailPrice: number
  title: string
  description: string
  isOriginal: boolean
}

export type Part = {
  _id?: string
  id: number
  year: string
  modelId: number
  brandId: number
  partId: number
  partType?: string
  brand?: string
  quantity?: number
  retailPrice?: number
  model?: string
  name?: string
  description?: string
  editDate?: string
}

export type BrandQuantity = {
  brand: string
  name: string
  quantity: number
}

export type PriorityRestockPart = {
  id: number
  year: string
  brandId: number
  modelId: number
  partId: number
  partType: string
  brand: string
  model: string
  name?: string
  quantity: number
  retailPrice: number
  status: string
  priority: string
  customerRepairCount: number
}

export type PriorityRestockModel = {
  year: string
  brandId: number
  modelId: number
  model: string
  parts: PriorityRestockPart[]
}

export type PriorityRestockBrand = {
  brand: string
  models?: PriorityRestockModel[]
  parts?: PriorityRestockPart[]
}

export type GroupedPartGroup = {
  parent: {
    code: string
    year: string
    brandId: number
    modelId: number
    brand: string
    model: string
    name: string
  }
  parts: {
    partId: number
    partType: string
    quantity: number
    retailPrice: number | null
  }[]
}

export type GroupedPartRow = GroupedPartGroup['parent'] & GroupedPartGroup['parts'][number]

export type CreatePartInput = {
  year: string
  modelId: number
  brandId: number
  partId: number
  partType?: string
  brand?: string
  quantity?: number
  model?: string
  name?: string
  description?: string
}

export type UpdatePartQuantityInput = {
  modelId: number
  brandId: number
  partId: number
  quantity: number
}

export type UpdatePartDetailsInput = {
  year: string
  modelId: number
  brandId: number
  partId: number
  partType: string
  brand: string
  quantity: number
  retailPrice?: number
  model: string
  name: string
  description?: string
}

export type LoginInput = {
  username: string
  password: string
}

export type LoginResponse = {
  access_token: string
}

export type Profile = {
  sub: number
  username: string
}

/* Authentication */

export async function login(credentials: LoginInput): Promise<LoginResponse> {
  const { data } = await apiClient.post<LoginResponse>('/auth/login', credentials)

  return data
}

export async function getProfile(): Promise<Profile> {
  const { data } = await apiClient.get<Profile>('/auth/profile')
  return data
}

/* Parts */

export async function getParts(): Promise<Part[]> {
  const { data } = await apiClient.get<Part[]>('/parts')
  return data
}

export async function getGroupedParts(signal?: AbortSignal): Promise<GroupedPartGroup[]> {
  const { data } = await apiClient.get<GroupedPartGroup[]>('/parts/grouped', { signal })
  return data
}

export async function getPartsByEditDate(
  params: { page: number; pageSize: number },
  signal?: AbortSignal,
): Promise<PaginatedResponse<Part>> {
  const { data } = await apiClient.get<PaginatedResponse<Part>>('/parts/edit-dates', {
    params,
    signal,
  })
  return data
}

export async function getPartById(id: string): Promise<Part> {
  const { data } = await apiClient.get<Part>(`/parts/${id}`)
  return data
}

export async function getPartByIdentifiers(
  modelId: number,
  brandId: number,
  partId: number,
): Promise<Part | null> {
  try {
    const { data } = await apiClient.get<Part>(`/parts/by-ids/${modelId}/${brandId}/${partId}`)

    return data
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 404) {
      return null
    }

    throw error
  }
}

export async function createPart(part: CreatePartInput): Promise<Part> {
  const { data } = await apiClient.post<Part>('/parts', part)
  return data
}

export async function updatePartQuantity(input: UpdatePartQuantityInput): Promise<Part> {
  const { data } = await apiClient.patch<Part>('/parts/update-quantity', input)

  return data
}

export async function updatePartDetails(input: UpdatePartDetailsInput): Promise<Part> {
  const { data } = await apiClient.patch<Part>('/parts/update-details', input)
  return data
}

export async function deletePart(id: string): Promise<Part | null> {
  const { data } = await apiClient.delete<Part | null>(`/parts/${id}`)
  return data
}

export async function exportParts(): Promise<Blob> {
  const { data } = await apiClient.get<Blob>('/parts/export', {
    responseType: 'blob',
  })

  return data
}

/* Prices */

export async function getPrice(url: string): Promise<PriceResult> {
  const { data } = await apiClient.get<PriceResult>('/api/price', {
    params: { url },
  })

  return data
}

export async function getPrices(urls: string[]): Promise<PriceResult[]> {
  const { data } = await apiClient.post<PriceResult[]>('/api/price/bulk', { urls })

  return data
}

export async function scrapeParts(url?: string): Promise<{ count: number; parts: ScrapedPart[] }> {
  const { data } = await apiClient.get<{
    count: number
    parts: ScrapedPart[]
  }>('/api/price/scrape', {
    params: url ? { url } : undefined,
  })

  return data
}

//paginated api call
export async function getPaginatedParts(params: PartsQuery, signal?: AbortSignal) {
  const { data } = await apiClient.get<PaginatedResponse<Part>>('/parts/paginated', {
    params, // axios builds ?page=1&pageSize=10 for you
    signal, // lets us cancel stale requests
  })
  return data
}

export async function searchParts(
  params: PartsSearchQuery,
  signal?: AbortSignal,
): Promise<PaginatedResponse<Part>> {
  const { data } = await apiClient.get<PaginatedResponse<Part>>('/parts/search', {
    params, // axios drops undefined values, so empty filters aren't sent
    signal,
  })
  return data
}

export async function getLowStockParts(
  params: { page: number; pageSize: number; maxQuantity?: number },
  signal?: AbortSignal,
): Promise<{ data: Part[]; total: number }> {
  const { data } = await apiClient.get('/parts/low-stock', { params, signal })
  return data
}

export async function getPriorityRestockParts(): Promise<PriorityRestockBrand[]> {
  const { data } = await apiClient.get<PriorityRestockBrand[]>('/parts/priority-restock')
  return data
}

export async function getQuantitiesByBrand(
  params: { brand?: string; partId?: number },
  signal?: AbortSignal,
): Promise<BrandQuantity[]> {
  const { data } = await apiClient.get<BrandQuantity[]>('/parts/quantity-by-brand', {
    params,
    signal,
  })
  return data
}

export async function getMaxModelId(
  brandId: number,
): Promise<{ brandId: number; maxModelId: number }> {
  const { data } = await apiClient.get<{ brandId: number; maxModelId: number }>(
    `/parts/brands/${brandId}/max-model-id`,
  )
  return data
}

export interface FindOrCreateResult {
  part: Part
  barcode: string
  modelCreated: boolean
}

export async function findOrCreatePart(part: CreatePartInput): Promise<FindOrCreateResult> {
  const { data } = await apiClient.post<FindOrCreateResult>('/parts/find-or-create', part)
  return data
}
