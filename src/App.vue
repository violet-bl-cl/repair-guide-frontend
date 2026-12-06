<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { useRoute } from 'vue-router'
import { useAuth } from './auth/useAuth'

const { isAuthenticated, profile, loadProfile, logout } = useAuth()
const route = useRoute()

const sidebarOpen = ref(true)

const menus = computed(() => [
  { label: 'Dashboard', icon: 'i-lucide-house', to: '/' },
  { label: 'Repair services', icon: 'i-lucide-coins', to: '/repair-services' },
  { label: 'Part repair', icon: 'i-lucide-circle-dollar-sign', to: '/part-repair' },
  { label: 'Customer list', icon: 'i-lucide-users-round', to: '/customer-list' },
  { label: 'Parts inventory', icon: 'i-lucide-database-search', to: '/part-list' },
  { label: 'Scan part', icon: 'i-lucide-scan-qr-code', to: '/part-scan' },
])

onMounted(loadProfile)
</script>

<template>
  <UApp :toaster="{ position: 'top-center' }">
    <Transition name="page-fade" mode="out-in">
      <div
        v-if="isAuthenticated && route.name !== 'login'"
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
            body: 'py-0',
          }"
        >
          <template #header>
            <RouterLink to="/" class="flex min-w-0 items-center gap-3 px-2 py-2">
              <img src="/centuryImgbw.png" alt="Century Repair" class="h-8 w-auto shrink-0" />
              <span
                v-if="sidebarOpen"
                class="truncate rounded-lg border border-white bg-neutral-800 px-3 py-1.5 font-semibold text-white"
              >
                Web Portal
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
          </header>
          <main
            class="min-h-0 flex-1 overflow-auto p-4 overflow-y-auto [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
          >
            <RouterView />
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
</style>
