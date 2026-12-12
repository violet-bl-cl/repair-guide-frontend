import { computed, ref, type Ref } from 'vue'
import { getCategoryItems, type CategoryItem, type CategoryKind } from '@/api/categoryItemApi'

const collections: Record<CategoryKind, Ref<CategoryItem[]>> = {
  part: ref([]),
  issue: ref([]),
}
const loadingPromises: Partial<Record<CategoryKind, Promise<void>>> = {}

async function loadCategoryItems(kind: CategoryKind, force = false) {
  const items = collections[kind]
  if (!force && items.value.length) return
  if (!force && loadingPromises[kind]) return loadingPromises[kind]

  const promise = getCategoryItems(kind)
    .then((loadedItems) => {
      items.value = loadedItems
    })
    .finally(() => {
      delete loadingPromises[kind]
    })
  loadingPromises[kind] = promise
  return promise
}

export function useCategoryItems(kind: CategoryKind) {
  const items = collections[kind]
  return {
    items,
    itemOptions: computed(() => items.value.map((item) => ({ label: item.name, value: item.name }))),
    itemIdOptions: computed(() => items.value.map((item) => ({ label: item.name, value: item.index }))),
    itemNames: computed<Record<number, string>>(() =>
      Object.fromEntries(items.value.map((item) => [item.index, item.name])),
    ),
    loadItems: (force = false) => loadCategoryItems(kind, force),
  }
}
