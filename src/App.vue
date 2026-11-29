<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { exportParts } from './api/partPriceApi'
import { useAuth } from './auth/useAuth'

const { isAuthenticated, profile, loadProfile, logout } = useAuth()

const isExporting = ref(false)
const exportFileName = computed(
  () => `all-device-parts-${new Date().toISOString().slice(0, 10)}.xlsx`,
)

async function handleExport(): Promise<void> {
  if (isExporting.value) return

  isExporting.value = true

  try {
    const file = await exportParts()
    const downloadUrl = URL.createObjectURL(file)
    const link = document.createElement('a')
    link.href = downloadUrl
    link.download = exportFileName.value
    document.body.appendChild(link)
    link.click()
    link.remove()
    URL.revokeObjectURL(downloadUrl)
  } finally {
    isExporting.value = false
  }
}

const menus = computed(() => [
  { label: '', icon: 'i-lucide-coins', to: '/repair-services' }, // was "icons" (typo)
  { label: '', icon: 'i-lucide-circle-dollar-sign', to: '/part-repair' },
  { label: '', icon: 'i-lucide-users-round', to: '/customer-list' },
  { label: '', icon: 'i-lucide-database-search', to: '/part-list' },
  { label: '', icon: 'i-lucide-scan-qr-code', to: '/part-scan' },
  {
    label: '',
    icon: 'i-lucide-sheet',
    onSelect: () => handleExport(),
  },
])

// same items plus logout, for the mobile side menu
const mobileMenus = computed(() => [
  ...menus.value,
  {
    label: 'Logout',
    icon: 'i-lucide-log-out',
    onSelect: () => logout(),
  },
])

onMounted(loadProfile)
</script>

<template>
  <UApp :toaster="{ position: 'top-center' }">
    <UHeader v-if="isAuthenticated">
      <template #left>
        <RouterLink to="/" class="flex items-center gap-2">
          <img src="/centuryImgbw.png" alt="Dashboard" class="h-8 w-auto" />
        </RouterLink>
      </template>

      <UNavigationMenu :items="menus" />

      <template #right>
        <span v-if="profile" class="hidden text-sm text-muted sm:inline">
          {{ profile.username }}
        </span>
        <UButton
          icon="i-lucide-log-out"
          label="Logout"
          color="neutral"
          variant="outline"
          size="sm"
          class="hidden sm:inline-flex"
          @click="logout"
        />
      </template>

      <template #body>
        <UNavigationMenu :items="mobileMenus" orientation="vertical" class="-mx-2.5" />
      </template>
    </UHeader>

    <UMain>
      <RouterView />
    </UMain>
  </UApp>
</template>
