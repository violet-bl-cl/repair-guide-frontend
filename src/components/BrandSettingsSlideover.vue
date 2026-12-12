<script setup lang="ts">
import axios from 'axios'
import { ref, watch } from 'vue'
import { createBrand, removeBrand } from '@/api/brandApi'
import { createCategoryItem, removeCategoryItem } from '@/api/categoryItemApi'
import { useBrands } from '@/composables/useBrands'
import { useCategoryItems } from '@/composables/useCategoryItems'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'

const open = defineModel<boolean>('open', { default: false })
const toast = useToast()
const { brands, brandItems, loadBrands, removeBrandFromList } = useBrands()
const { items: parts, itemIdOptions: partItems, loadItems: loadParts } = useCategoryItems('part')
const { items: issues, itemIdOptions: issueItems, loadItems: loadIssues } = useCategoryItems('issue')
const newBrandName = ref('')
const newPartName = ref('')
const newIssueName = ref('')
const selectedBrandId = ref<number | undefined>()
const selectedPartId = ref<number | undefined>()
const selectedIssueId = ref<number | undefined>()
const saving = ref(false)
const removing = ref(false)

watch(open, (isOpen) => {
  if (isOpen) {
    loadBrands(true)
    loadParts(true)
    loadIssues(true)
  }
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

async function addCategory(kind: 'part' | 'issue', name: string, clear: () => void) {
  const value = name.trim()
  if (!value || saving.value) return
  saving.value = true
  try {
    await createCategoryItem(kind, value)
    await (kind === 'part' ? loadParts(true) : loadIssues(true))
    clear()
    toast.add({ title: `${kind === 'part' ? 'Part' : 'Issue'} added`, color: 'success' })
  } catch (error) {
    const message = axios.isAxiosError(error) ? (error.response?.data?.message ?? error.message) : error
    toast.add({ title: `Could not add ${kind}`, description: String(message), color: 'error' })
  } finally {
    saving.value = false
  }
}

async function deleteCategory(kind: 'part' | 'issue') {
  const selectedId = kind === 'part' ? selectedPartId.value : selectedIssueId.value
  const collection = kind === 'part' ? parts.value : issues.value
  const item = collection.find((candidate) => candidate.index === selectedId)
  if (!item || removing.value) return
  removing.value = true
  try {
    await removeCategoryItem(kind, item.name)
    await (kind === 'part' ? loadParts(true) : loadIssues(true))
    if (kind === 'part') selectedPartId.value = undefined
    else selectedIssueId.value = undefined
    toast.add({ title: `${kind === 'part' ? 'Part' : 'Issue'} removed`, color: 'success' })
  } catch (error) {
    const message = axios.isAxiosError(error) ? (error.response?.data?.message ?? error.message) : error
    toast.add({ title: `Could not remove ${kind}`, description: String(message), color: 'error' })
  } finally {
    removing.value = false
  }
}

async function deleteBrand() {
  const brand = brands.value.find((item) => item.id === selectedBrandId.value)
  if (!brand || removing.value) return

  removing.value = true
  try {
    await removeBrand(brand.name)
    removeBrandFromList(brand.id)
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
  <USlideover
    v-model:open="open"
    side="right"
    :ui="{ overlay: 'z-[1000]', content: 'z-[1001]', body: 'p-4 sm:p-6' }"
    title="Category settings"
    description="Manage brands, parts, and issues available in forms."
  >
    <template #body>
      <div class="space-y-5">
        <div class="rounded-md bg-elevated px-3 py-2 text-xs text-muted">
          Add new options or remove existing ones used throughout the app.
        </div>

        <section class="rounded-md border border-default bg-default p-4">
          <div class="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-semibold">Brands</h2>
              <p class="text-xs text-muted">{{ brands.length }} available</p>
            </div>
            <UIcon name="i-lucide-tag" class="size-4 text-muted" />
          </div>
          <div class="space-y-3">
            <div class="space-y-2">
              <p class="text-xs font-medium">Add brand</p>
              <UInput v-model="newBrandName" placeholder="Enter brand name" class="w-full" @keyup.enter="addBrand" />
              <UButton label="Add brand" icon="i-lucide-plus" color="neutral" variant="outline" class="w-full justify-center" :loading="saving" :disabled="!newBrandName.trim() || saving" @click="addBrand" />
            </div>
            <div class="border-t border-default pt-3 space-y-2">
              <p class="text-xs font-medium">Remove brand</p>
              <USelect v-model="selectedBrandId" :items="brandItems" value-key="value" placeholder="Select a brand" class="w-full" :ui="{ content: 'z-[1100]' }" />
              <UButton label="Remove selected brand" icon="i-lucide-trash-2" color="error" variant="outline" class="w-full justify-center" :loading="removing" :disabled="selectedBrandId === undefined || removing" @click="deleteBrand" />
            </div>
          </div>
        </section>

        <section class="rounded-md border border-default bg-default p-4">
          <div class="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-semibold">Parts</h2>
              <p class="text-xs text-muted">{{ parts.length }} available</p>
            </div>
            <UIcon name="i-lucide-wrench" class="size-4 text-muted" />
          </div>
          <div class="space-y-3">
            <div class="space-y-2">
              <p class="text-xs font-medium">Add part</p>
              <UInput v-model="newPartName" placeholder="Enter part name" class="w-full" @keyup.enter="addCategory('part', newPartName, () => newPartName = '')" />
              <UButton label="Add part" icon="i-lucide-plus" color="neutral" variant="outline" class="w-full justify-center" :loading="saving" :disabled="!newPartName.trim() || saving" @click="addCategory('part', newPartName, () => newPartName = '')" />
            </div>
            <div class="border-t border-default pt-3 space-y-2">
              <p class="text-xs font-medium">Remove part</p>
              <USelect v-model="selectedPartId" :items="partItems" value-key="value" placeholder="Select a part" class="w-full" :ui="{ content: 'z-[1100]' }" />
              <UButton label="Remove selected part" icon="i-lucide-trash-2" color="error" variant="outline" class="w-full justify-center" :loading="removing" :disabled="selectedPartId === undefined || removing" @click="deleteCategory('part')" />
            </div>
          </div>
        </section>

        <section class="rounded-md border border-default bg-default p-4">
          <div class="mb-4 flex items-center justify-between gap-3">
            <div>
              <h2 class="text-sm font-semibold">Issues</h2>
              <p class="text-xs text-muted">{{ issues.length }} available</p>
            </div>
            <UIcon name="i-lucide-circle-alert" class="size-4 text-muted" />
          </div>
          <div class="space-y-3">
            <div class="space-y-2">
              <p class="text-xs font-medium">Add issue</p>
              <UInput v-model="newIssueName" placeholder="Enter issue name" class="w-full" @keyup.enter="addCategory('issue', newIssueName, () => newIssueName = '')" />
              <UButton label="Add issue" icon="i-lucide-plus" color="neutral" variant="outline" class="w-full justify-center" :loading="saving" :disabled="!newIssueName.trim() || saving" @click="addCategory('issue', newIssueName, () => newIssueName = '')" />
            </div>
            <div class="border-t border-default pt-3 space-y-2">
              <p class="text-xs font-medium">Remove issue</p>
              <USelect v-model="selectedIssueId" :items="issueItems" value-key="value" placeholder="Select an issue" class="w-full" :ui="{ content: 'z-[1100]' }" />
              <UButton label="Remove selected issue" icon="i-lucide-trash-2" color="error" variant="outline" class="w-full justify-center" :loading="removing" :disabled="selectedIssueId === undefined || removing" @click="deleteCategory('issue')" />
            </div>
          </div>
        </section>
      </div>
    </template>
  </USlideover>
</template>
