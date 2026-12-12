import { apiClient } from '@/api/apiClient'

export type CategoryKind = 'part' | 'issue'

export type CategoryItem = {
  _id?: string
  category?: CategoryKind
  id: number
  index: number
  name: string
}

type CategoryResponse = unknown

function normalizeCategoryItems(response: CategoryResponse): CategoryItem[] {
  const payload = response && typeof response === 'object' ? response as Record<string, unknown> : null
  const source = Array.isArray(response)
    ? response
    : Array.isArray(payload?.data)
      ? payload.data
      : Array.isArray(payload?.items)
        ? payload.items
        : Array.isArray(payload?.parts)
          ? payload.parts
          : Array.isArray(payload?.issues)
            ? payload.issues
            : payload?.name || payload?.label
              ? [payload]
              : []

  return source
    .map((item, index) => {
      if (typeof item === 'string') {
        return { id: index + 1, index: index + 1, name: item.trim() }
      }
      const record = item as Record<string, unknown>
      const name = String(record.name ?? record.label ?? record.value ?? '').trim()
      const itemIndex = Number(record.index ?? record.id ?? record.itemId ?? record.value)
      const id = Number.isFinite(itemIndex) && itemIndex > 0 ? itemIndex : index + 1
      const category: CategoryKind | undefined =
        record.category === 'part' || record.category === 'issue'
          ? record.category
          : undefined
      return {
        _id: typeof record._id === 'string' ? record._id : undefined,
        category,
        id,
        index: id,
        name,
      }
    })
    .filter((item) => item.name)
    .filter((item, index, all) => all.findIndex((candidate) => candidate.name === item.name) === index)
}

export async function getCategoryItems(kind: CategoryKind): Promise<CategoryItem[]> {
  const { data } = await apiClient.get<CategoryResponse>(`/parts/${kind === 'part' ? 'parts' : 'issues'}`)
  return normalizeCategoryItems(data)
}

export async function createCategoryItem(kind: CategoryKind, name: string): Promise<CategoryItem | null> {
  const { data } = await apiClient.post<CategoryResponse>(`/parts/${kind === 'part' ? 'parts' : 'issues'}`, { name })
  return normalizeCategoryItems(data)[0] ?? null
}

export async function removeCategoryItem(kind: CategoryKind, name: string): Promise<void> {
  await apiClient.delete(`/parts/${kind === 'part' ? 'parts' : 'issues'}/${encodeURIComponent(name)}`)
}
