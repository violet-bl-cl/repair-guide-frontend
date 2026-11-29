<script setup lang="ts">
import { ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import { useAuth } from '@/auth/useAuth'

const { login } = useAuth()
const route = useRoute()
const router = useRouter()

const form = ref({ username: '', password: '' })
const loading = ref(false)
const error = ref<string | null>(null)

async function submit() {
  if (!form.value.username || !form.value.password) {
    error.value = 'Enter your username and password'
    return
  }
  loading.value = true
  error.value = null
  try {
    await login(form.value)
    router.push((route.query.redirect as string) || '/')
  } catch (e) {
    error.value =
      axios.isAxiosError(e) && e.response?.status === 401
        ? 'Wrong username or password'
        : 'Could not log in, please try again'
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <div class="flex min-h-dvh items-center justify-center p-4">
    <UCard class="w-full max-w-sm">
      <template #header>
        <h1 class="text-lg font-semibold">Sign in</h1>
      </template>

      <form class="flex flex-col gap-3" @submit.prevent="submit">
        <UInput
          v-model="form.username"
          placeholder="Username"
          autocomplete="username"
          class="w-full"
        />
        <UInput
          v-model="form.password"
          type="password"
          placeholder="Password"
          autocomplete="current-password"
          class="w-full"
        />
        <p v-if="error" class="text-sm text-red-500">{{ error }}</p>
        <UButton type="submit" label="Login" :loading="loading" block />
      </form>
    </UCard>
  </div>
</template>
