<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { gsap } from 'gsap'

const frontPhone = ref<HTMLImageElement | null>(null)
const rearPhone = ref<HTMLImageElement | null>(null)
let phoneTweens: gsap.core.Tween[] = []

onMounted(() => {
  const images = [frontPhone.value, rearPhone.value].filter(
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

onBeforeUnmount(() => phoneTweens.forEach((tween) => tween.kill()))
</script>

<template>
  <div class="relative flex min-h-screen w-full flex-col overflow-hidden md:h-screen md:flex-row">
    <div
      class="relative z-10 flex h-[38vh] shrink-0 items-end justify-center overflow-hidden md:h-full md:w-[32.5%] md:overflow-visible"
    >
      <div class="absolute inset-0 flex items-end justify-center">
        <img
          ref="frontPhone"
          src="/white-background-left.png"
          alt="Front of a phone"
          class="h-[60%] w-auto max-w-[48%] object-contain object-bottom md:h-[52%] md:max-w-none"
        />
        <img
          ref="rearPhone"
          src="/white-background-left-r.png"
          alt="Back of a phone"
          class="h-[54%] w-auto max-w-[43%] object-contain object-bottom md:h-[46.8%] md:max-w-none"
        />
      </div>
    </div>

    <div
      class="relative z-10 flex min-h-[62vh] min-w-0 flex-1 items-center justify-center p-6 md:h-full md:min-h-0"
    >
      <section class="w-full max-w-sm rounded-md p-2 text-black sm:p-4">
        <div class="mb-10 flex items-center gap-4 pb-3">
          <img
            src="/centuryBlack.png"
            alt="21st Century logo"
            class="h-7 w-7 shrink-0 object-contain"
          />
          <h1 class="text-lg font-semibold">Web Portal</h1>
        </div>
        <p class="pb-2 text-sm font-semibold">404</p>
        <h2 class="text-sm">Page Not Found</h2>
        <p class="mt-2 text-sm text-muted">
          The page you’re looking for doesn’t exist or may have moved.
        </p>
        <UButton
          to="/"
          icon="i-lucide-house"
          label="Back to dashboard"
          color="neutral"
          variant="solid"
          size="sm"
          class="mt-6 w-[180px] justify-center"
        />
      </section>
    </div>
  </div>
</template>
