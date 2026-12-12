import { apiClient } from '@/api/apiClient'

export type Brand = {
  id: number
  name: string
}

type BrandResponse = unknown

function normalizeBrands(response: BrandResponse): Brand[] {
  const payload = response && typeof response === 'object' ? response as Record<string, unknown> : null
  const source = Array.isArray(response)
    ? response
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.brands)
        ? payload.brands
        : payload?.name || payload?.brand
          ? [payload]
          : []

  return source
    .map((item, index) => {
      if (typeof item === 'string') {
        return { id: index + 1, name: item.trim() }
      }

      const itemRecord = item as Record<string, unknown>
      const name = String(itemRecord.name ?? itemRecord.brand ?? itemRecord.label ?? '').trim()
      // The parts service identifies brands with `index`. Keep accepting the
      // older field names as well so existing responses remain compatible.
      const rawId = itemRecord.index ?? itemRecord.id ?? itemRecord.brandId ?? itemRecord.value
      const id = Number(rawId)
      return { id: Number.isFinite(id) && id > 0 ? id : index + 1, name }
    })
    .filter((brand) => brand.name)
    .filter(
      (brand, index, all) =>
        all.findIndex((candidate) => candidate.name === brand.name) === index,
    )
}

export async function getBrands(): Promise<Brand[]> {
  const { data } = await apiClient.get<BrandResponse>('/parts/brands')
  return normalizeBrands(data)
}

export async function createBrand(name: string): Promise<Brand | null> {
  const { data } = await apiClient.post<BrandResponse>('/parts/brands', { name })
  const brands = normalizeBrands(data)
  return brands[0] ?? null
}

export async function removeBrand(name: string): Promise<void> {
  await apiClient.delete(`/parts/brands/${encodeURIComponent(name)}`)
}
