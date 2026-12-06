<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from './auth/useAuth'

const { isAuthenticated, profile, loadProfile, logout } = useAuth()
const route = useRoute()

const sidebarOpen = ref(true)
const localDateTime = ref('')
let clockInterval: ReturnType<typeof setInterval> | undefined

const menus = computed(() => [
  { label: 'Dashboard', icon: 'i-lucide-house', to: '/' },
  { label: 'Repair services', icon: 'i-lucide-wrench', to: '/repair-services' },
  { label: 'Repair prices', icon: 'i-lucide-circle-dollar-sign', to: '/part-repair' },
  { label: 'Customers', icon: 'i-lucide-users-round', to: '/customer-list' },
  { label: 'SCR Customers', icon: 'i-lucide-users-round', to: '/customer-list' },
  { label: 'Parts inventory', icon: 'i-lucide-database-search', to: '/part-list' },
])

const utilityMenus = computed(() => [
  { label: 'Scanner', icon: 'i-lucide-scan-qr-code', to: '/part-scan' },
])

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

  localDateTime.value = `Time: ${time} | Date: ${date}`
}

onMounted(() => {
  loadProfile()
  updateLocalDateTime()
  clockInterval = setInterval(updateLocalDateTime, 60_000)
})

onBeforeUnmount(() => {
  if (clockInterval) clearInterval(clockInterval)
})
</script>

<template>
  <UApp :toaster="{ position: 'top-center' }">
    <Transition name="page-fade" mode="out-in">
      <div
        v-if="isAuthenticated && route.name !== 'login' && route.name !== 'not-found'"
        class="flex h-dvh w-full overflow-hidden"
      >
        <USidebar
          v-model:open="sidebarOpen"
          collapsible="icon"
          rail
          :ui="{
            root: 'dark',
            container: 'h-full',
            inner: 'bg-neutral-950 divide-transparent',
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
                class="truncate rounded-lg border border-white bg-neutral-800 px-3 py-1.5 font-normal text-white"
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
              <div class="border-t border-neutral-800 pt-2">
                <p v-if="sidebarOpen" class="px-2 pb-1 text-xs font-semibold text-muted">
                  Utilities
                </p>
                <UNavigationMenu
                  :key="sidebarOpen ? 'utilities-expanded' : 'utilities-collapsed'"
                  :items="utilityMenus"
                  orientation="vertical"
                  :ui="{ link: 'p-1.5 overflow-hidden' }"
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
                  @click="logout"
                />
              </div>
            </div>
          </template>
        </USidebar>

        <div class="flex min-w-0 flex-1 flex-col">
          <header class="flex h-14 shrink-0 items-center border-b border-default px-4">
            <UButton
              icon="i-lucide-panel-left"
              color="neutral"
              variant="ghost"
              aria-label="Toggle sidebar"
              @click="sidebarOpen = !sidebarOpen"
            />
            <span
              class="min-w-0 flex-1 whitespace-nowrap text-right text-xs tabular-nums text-muted"
            >
              {{ localDateTime }}
            </span>
          </header>
          <main
            class="min-h-0 flex-1 overflow-auto p-4 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <div class="grid min-h-full">
              <RouterView v-slot="{ Component }">
                <Transition name="view-fade" appear>
                  <component
                    :is="Component"
                    :key="route.path"
                    class="col-start-1 row-start-1 min-w-0"
                  />
                </Transition>
              </RouterView>
            </div>
          </main>
        </div>
      </div>

      <main v-else class="h-dvh overflow-auto">
        <RouterView />
      </main>
    </Transition>
  </UApp>
</template>

<style>
.page-fade-enter-active,
.page-fade-leave-active {
  transition: opacity 250ms ease;
}

.page-fade-enter-from,
.page-fade-leave-to {
  opacity: 0;
}

.view-fade-enter-active,
.view-fade-leave-active {
  transition: opacity 250ms ease;
}

.view-fade-enter-from,
.view-fade-leave-to {
  opacity: 0;
}
</style>
