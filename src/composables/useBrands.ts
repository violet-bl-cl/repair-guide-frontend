import { computed, ref } from 'vue'
import { getBrands, type Brand } from '@/api/brandApi'

const brands = ref<Brand[]>([])
let loadingPromise: Promise<void> | null = null

async function loadBrands(force = false) {
  if (!force && brands.value.length) return
  if (!force && loadingPromise) return loadingPromise

  loadingPromise = getBrands()
    .then((loadedBrands) => {
      brands.value = loadedBrands
    })
    .finally(() => {
      loadingPromise = null
    })

  return loadingPromise
}

function removeBrandFromList(id: number) {
  brands.value = brands.value.filter((brand) => brand.id !== id)
}

export function useBrands() {
  return {
    brands,
    brandItems: computed(() =>
      brands.value.map((brand) => ({ label: brand.name, value: brand.id })),
    ),
    brandNames: computed<Record<number, string>>(() =>
      Object.fromEntries(brands.value.map((brand) => [brand.id, brand.name])),
    ),
    loadBrands,
    removeBrandFromList,
  }
}
