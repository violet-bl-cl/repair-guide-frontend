<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from './auth/useAuth'
import BrandSettingsSlideover from '@/components/BrandSettingsSlideover.vue'
import EmailSettingsSlideover from '@/components/EmailSettingsSlideover.vue'
import DeviceScanner from '@/views/DeviceScan.vue'
import { getBusyStatus } from '@/api/salesReportApi'

const { isAuthenticated, profile, loadProfile, logout } = useAuth()
const route = useRoute()

const sidebarOpen = ref(true)
const brandSettingsOpen = ref(false)
const emailSettingsOpen = ref(false)
const scannerOpen = ref(false)
const busyStatusMessage = ref('Status: Checking…')
const timeMessage = ref('Time: 00:00')
const dateMessage = ref('Date: 00/00/0000')
const localDateTime = ref('')
let clockInterval: ReturnType<typeof setInterval> | undefined
let busyStatusInterval: ReturnType<typeof setInterval> | undefined

const menus = computed(() => [
  { label: 'Dashboard', icon: 'i-lucide-house', to: '/' },
  { label: 'Repair services', icon: 'i-lucide-wrench', to: '/repair-services' },
  { label: 'Repair prices', icon: 'i-lucide-circle-dollar-sign', to: '/part-repair' },
  { label: 'Customers', icon: 'i-lucide-users-round', to: '/customer-list' },
  { label: 'Requests', icon: 'i-lucide-clipboard-list', to: '/request-list' },
  { label: 'Sales report', icon: 'i-lucide-chart-no-axes-combined', to: '/sales-report' },
  { label: 'Warranty report', icon: 'i-lucide-shield-check', to: '/warrenty-report' },
  { label: 'Statistics', icon: 'i-lucide-chart-column', to: '/statistics' },
  { label: 'Management', icon: 'i-lucide-database-search', to: '/part-list' },
])

watch(
  isAuthenticated,
  (authenticated) => {
    if (authenticated) sidebarOpen.value = true
    else {
      brandSettingsOpen.value = false
      emailSettingsOpen.value = false
      scannerOpen.value = false
    }
  },
  { immediate: true },
)

function handleLogout() {
  sidebarOpen.value = true
  brandSettingsOpen.value = false
  emailSettingsOpen.value = false
  logout()
}

function updateLocalDateTime() {
  const now = new Date()
  const time = new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now)
  const date = new Intl.DateTimeFormat('en-GB', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now)

  timeMessage.value = `Time: ${time}`
  dateMessage.value = `Date: ${date}`
  localDateTime.value = `${timeMessage.value} | ${dateMessage.value}`
}

async function updateBusyStatus() {
  try {
    const result = await getBusyStatus()
    busyStatusMessage.value = `Status: ${result.status.toLowerCase() === 'busy' ? 'Busy' : 'Not busy'}`
  } catch {
    busyStatusMessage.value = 'Status: Not busy'
  }
}

onMounted(() => {
  loadProfile()
  updateLocalDateTime()
  updateBusyStatus()
  clockInterval = setInterval(updateLocalDateTime, 60_000)
  busyStatusInterval = setInterval(updateBusyStatus, 60_000)
})

onBeforeUnmount(() => {
  if (clockInterval) clearInterval(clockInterval)
  if (busyStatusInterval) clearInterval(busyStatusInterval)
})
</script>

<template>
  <UApp :toaster="{ position: 'top-center' }">
    <Transition name="fade" mode="out-in">
      <div
        v-if="isAuthenticated && route.name !== 'login' && route.name !== 'not-found'"
        key="authenticated-shell"
        class="flex h-dvh w-full overflow-hidden"
      >
        <USidebar
          v-model:open="sidebarOpen"
          collapsible="icon"
          rail
          class="app-sidebar"
          :ui="{
            root: 'dark',
            container: 'h-full',
            inner: 'bg-[#1e1e1e] divide-transparent',
            header: 'px-0',
            body: 'py-0',
            footer: 'w-full flex-col items-stretch gap-2 px-2 py-3',
          }"
        >
          <template #header>
            <RouterLink to="/" class="flex min-w-0 items-center gap-3 px-1 py-2">
              <img
                src="/centuryImgbw.png"
                alt="Century Repair"
                class="h-12 w-12 shrink-0 object-contain"
              />
              <span
                v-if="sidebarOpen"
                class="portal-badge truncate rounded-md bg-[#333333] px-3 py-1.5 font-normal text-white"
              >
                Web Portal <span class="ml-1 text-[10px] text-neutral-300">v1.0</span>
              </span>
            </RouterLink>
          </template>

          <template #default="{ state }">
            <UNavigationMenu
              :key="state"
              :items="menus"
              orientation="vertical"
              :ui="{ link: 'p-1.5 overflow-hidden' }"
            />
          </template>

          <template #footer>
            <div class="flex w-full min-w-0 flex-col gap-2">
              <div class="border-t border-[#333333] pt-2">
                <p v-if="sidebarOpen" class="sidebar-section-label px-2 pb-1 text-xs font-semibold">
                  Utilities
                </p>
                <UButton
                  icon="i-lucide-scan-qr-code"
                  :label="sidebarOpen ? 'Scanner' : undefined"
                  color="neutral"
                  variant="outline"
                  :square="!sidebarOpen"
                  class="scanner-trigger w-full justify-start p-1.5"
                  :aria-label="sidebarOpen ? undefined : 'Scanner'"
                  @click="scannerOpen = true"
                />
                <UButton
                  icon="i-lucide-mail"
                  :label="sidebarOpen ? 'Email' : undefined"
                  color="neutral"
                  variant="ghost"
                  :square="!sidebarOpen"
                  class="w-full justify-start p-1.5"
                  :aria-label="sidebarOpen ? undefined : 'Email'"
                  @click="emailSettingsOpen = true"
                />
                <UButton
                  icon="i-lucide-settings-2"
                  label="Settings"
                  color="neutral"
                  variant="ghost"
                  :square="!sidebarOpen"
                  class="w-full justify-start p-1.5"
                  :aria-label="sidebarOpen ? undefined : 'Settings'"
                  @click="brandSettingsOpen = true"
                />
              </div>

              <div class="flex min-w-0 items-center gap-2">
                <span v-if="sidebarOpen" class="min-w-0 flex-1 truncate px-2 text-sm text-muted">
                  {{ profile?.username || 'Account' }}
                </span>
                <UButton
                  icon="i-lucide-log-out"
                  :label="sidebarOpen ? 'Logout' : undefined"
                  color="neutral"
                  variant="ghost"
                  :square="!sidebarOpen"
                  class="shrink-0"
                  :aria-label="sidebarOpen ? undefined : 'Logout'"
                  @click="handleLogout"
                />
              </div>
            </div>
          </template>
        </USidebar>

        <div class="flex min-w-0 flex-1 flex-col">
          <header class="relative flex h-14 shrink-0 items-center border-b border-default px-4">
            <UButton
              icon="i-lucide-panel-left"
              color="neutral"
              variant="ghost"
              aria-label="Toggle sidebar"
              @click="sidebarOpen = !sidebarOpen"
            />
            <div
              class="pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden px-16"
            >
              <Transition name="welcome-fade" mode="out-in">
                <span
                  :key="busyStatusMessage"
                  class="truncate text-sm font-medium text-muted sm:text-base"
                >
                  {{ busyStatusMessage }}
                </span>
              </Transition>
            </div>
            <span
              class="min-w-0 flex-1 whitespace-nowrap text-right text-xs tabular-nums text-muted"
            >
              {{ localDateTime }}
            </span>
          </header>
          <main
            class="min-h-0 flex-1 overflow-auto p-4 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div class="grid min-h-full w-full min-w-0">
              <RouterView v-slot="{ Component, route: currentRoute }">
                <Transition name="fade">
                  <component :is="Component" :key="currentRoute.fullPath" />
                </Transition>
              </RouterView>
            </div>
          </main>
        </div>
        <BrandSettingsSlideover v-model:open="brandSettingsOpen" />
        <EmailSettingsSlideover v-model:open="emailSettingsOpen" />
        <USlideover
          v-model:open="scannerOpen"
          side="right"
          title="Device scanner"
          description="Scan a part barcode to find or update its inventory record."
          :ui="{ overlay: 'z-[1000]', content: 'z-[1001]', body: 'p-4 sm:p-6' }"
        >
          <template #body>
            <DeviceScanner />
          </template>
        </USlideover>
      </div>

      <main v-else key="public-shell" class="h-dvh overflow-auto">
        <RouterView v-slot="{ Component, route: currentRoute }">
          <Transition name="fade">
            <component :is="Component" :key="currentRoute.fullPath" />
          </Transition>
        </RouterView>
      </main>
    </Transition>
  </UApp>
</template>

<style>
.fade-enter-active,
.fade-leave-active {
  transition:
    opacity 350ms ease,
    transform 350ms ease;
}

.fade-enter-from,
.fade-leave-to {
  opacity: 0;
  transform: translateY(8px);
}

.report-fade-enter-active,
.report-fade-leave-active {
  transition:
    opacity 220ms ease,
    transform 220ms ease;
}

.report-fade-enter-from,
.report-fade-leave-to {
  opacity: 0;
  transform: translateY(4px);
}

.welcome-fade-enter-active,
.welcome-fade-leave-active {
  transition:
    opacity 450ms ease,
    transform 450ms ease;
}

.welcome-fade-enter-from {
  opacity: 0;
  transform: translateY(-12px);
}

.welcome-fade-leave-to {
  opacity: 0;
  transform: translateY(12px);
}

.portal-badge {
  overflow: visible;
}
</style>
