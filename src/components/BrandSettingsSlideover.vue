<script setup lang="ts">
import axios from 'axios'
import { ref, watch } from 'vue'
import { createBrand, removeBrand } from '@/api/brandApi'
import { useBrands } from '@/composables/useBrands'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'

const open = defineModel<boolean>('open', { default: false })
const toast = useToast()
const { brands, brandItems, loadBrands } = useBrands()
const newBrandName = ref('')
const selectedBrandId = ref<number | undefined>()
const saving = ref(false)
const removing = ref(false)

watch(open, (isOpen) => {
  if (isOpen) loadBrands(true)
})

async function addBrand() {
  const name = newBrandName.value.trim()
  if (!name || saving.value) return

  saving.value = true
  try {
    await createBrand(name)
    await loadBrands(true)
    newBrandName.value = ''
    toast.add({ title: 'Brand added', color: 'success' })
  } catch (error) {
    const message = axios.isAxiosError(error) ? (error.response?.data?.message ?? error.message) : error
    toast.add({ title: 'Could not add brand', description: String(message), color: 'error' })
  } finally {
    saving.value = false
  }
}

async function deleteBrand() {
  const brand = brands.value.find((item) => item.id === selectedBrandId.value)
  if (!brand || removing.value) return

  removing.value = true
  try {
    await removeBrand(brand.name)
    await loadBrands(true)
    selectedBrandId.value = undefined
    toast.add({ title: 'Brand removed', color: 'success' })
  } catch (error) {
    const message = axios.isAxiosError(error) ? (error.response?.data?.message ?? error.message) : error
    toast.add({ title: 'Could not remove brand', description: String(message), color: 'error' })
  } finally {
    removing.value = false
  }
}
</script>

<template>
  <USlideover v-model:open="open" side="right" title="Brand categories" description="Manage the brands available in customer and part forms.">
    <template #body>
      <div class="space-y-6">
        <section class="space-y-3">
          <h2 class="text-sm font-semibold">Add brand</h2>
          <UInput v-model="newBrandName" placeholder="Brand name" class="w-full" @keyup.enter="addBrand" />
          <UButton label="Add brand" icon="i-lucide-plus" :loading="saving" :disabled="!newBrandName.trim() || saving" @click="addBrand" />
        </section>

        <section class="space-y-3 border-t border-default pt-5">
          <h2 class="text-sm font-semibold">Remove brand</h2>
          <USelect v-model="selectedBrandId" :items="brandItems" placeholder="Select a brand to remove" class="w-full" />
          <UButton label="Remove selected brand" icon="i-lucide-trash-2" color="error" variant="soft" :loading="removing" :disabled="selectedBrandId === undefined || removing" @click="deleteBrand" />
        </section>
      </div>
    </template>
  </USlideover>
</template>
