<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import axios from 'axios'
import { useAuth } from '@/auth/useAuth'
import { gsap } from 'gsap'

const { login } = useAuth()
const route = useRoute()
const router = useRouter()

const form = ref({ username: '', password: '' })
const loading = ref(false)
const error = ref<string | null>(null)
const newZealandTime = ref('')
const phoneImage = ref<HTMLImageElement | null>(null)
const rearPhoneImage = ref<HTMLImageElement | null>(null)
let phoneTweens: gsap.core.Tween[] = []
let clockInterval: ReturnType<typeof setInterval> | undefined

function updateNewZealandTime() {
  const now = new Date()
  const time = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Pacific/Auckland',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(now)
  const date = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Pacific/Auckland',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(now)

  newZealandTime.value = `Time: ${time} | Date: ${date} | Country: NZ`
}

onMounted(() => {
  updateNewZealandTime()
  clockInterval = setInterval(updateNewZealandTime, 60_000)

  const images = [phoneImage.value, rearPhoneImage.value].filter(
    (image): image is HTMLImageElement => image !== null,
  )

  phoneTweens = images.map((image, index) =>
    gsap.fromTo(
      image,
      { y: 6 },
      {
        y: 12,
        duration: 24,
        delay: index * 0.7,
        ease: 'sine.inOut',
        repeat: -1,
        yoyo: true,
      },
    ),
  )
})

onBeforeUnmount(() => {
  phoneTweens.forEach((tween) => tween.kill())
  if (clockInterval) clearInterval(clockInterval)
})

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
  <div class="relative flex min-h-dvh w-full flex-col overflow-hidden md:h-dvh md:flex-row">
    <!-- <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-0 bg-[url('/inner-background.jpg')] bg-[length:100%_auto] bg-center bg-no-repeat"
    />
    <div
      aria-hidden="true"
      class="pointer-events-none absolute inset-0 z-[1] bg-[linear-gradient(to_bottom,transparent_100%%,white_100%)]"
    /> -->

    <div
      class="relative z-10 flex h-[38dvh] shrink-0 items-end justify-center overflow-hidden md:h-full md:w-[32.5%] md:overflow-visible"
    >
      <div class="absolute inset-0 flex items-end justify-center">
        <img
          ref="phoneImage"
          src="/white-background-left.png"
          alt="Front of a phone"
          class="h-[60%] w-auto max-w-[48%] object-contain object-bottom md:h-[52%] md:max-w-none"
        />
        <img
          ref="rearPhoneImage"
          src="/white-background-left-r.png"
          alt="Back of a phone"
          class="h-[54%] w-auto max-w-[43%] object-contain object-bottom md:h-[46.8%] md:max-w-none"
        />
      </div>
    </div>

    <div
      class="relative z-10 flex min-h-[62dvh] min-w-0 flex-1 items-center justify-center p-6 md:h-full md:min-h-0"
    >
      <section class="w-full max-w-sm rounded-md p-2 text-black sm:p-4">
        <div class="mb-10 flex items-center gap-4 pb-3 flex items-center">
          <img
            src="/centuryBlack.png"
            alt="21st Century logo"
            class="h-7 w-7 shrink-0 object-contain"
          />
          <h1 class="text-lg text-semi-bold">Web Portal Login</h1>
        </div>
        <h1 class="text-sm pb-3">Sign In | Login</h1>
        <form class="flex flex-col gap-3" @submit.prevent="submit">
          <UInput
            v-model="form.username"
            placeholder="Username"
            autocomplete="username"
            class="w-full"
            :ui="{ base: 'rounded-none' }"
          />
          <UInput
            v-model="form.password"
            type="password"
            placeholder="Password"
            autocomplete="current-password"
            class="w-full"
            :ui="{ base: 'rounded-none' }"
          />
          <p v-if="error" class="text-sm text-red-300">{{ error }}</p>
          <div class="flex w-full items-center justify-between gap-2">
            <UButton
              type="submit"
              icon="i-lucide-log-in"
              label="Login"
              color="neutral"
              variant="solid"
              size="sm"
              :loading="loading"
              class="w-[150px] shrink-0 justify-center"
            />
            <div class="min-w-0 flex-1 whitespace-nowrap text-right text-[9px] leading-tight">
              <span class="block">21st Century Electronics</span>
              <span class="block">Limited © Copyright</span>
            </div>
          </div>
          <p class="mt-[10px] text-center text-[10px] leading-tight">{{ newZealandTime }}</p>
        </form>
      </section>
    </div>
  </div>
</template>
