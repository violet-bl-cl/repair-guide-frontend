<script setup lang="ts">
import axios from 'axios'
import { computed, ref, watch } from 'vue'
import { useToast } from '@nuxt/ui/runtime/composables/useToast.js'
import { getEmailSettings, updatePrimaryEmail } from '@/api/emailApi'

const open = defineModel<boolean>('open', { default: false })
const toast = useToast()
const primaryEmail = ref('')
const loading = ref(false)
const saving = ref(false)

const emailIsValid = computed(() => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(primaryEmail.value.trim()))

watch(open, async (isOpen) => {
  if (!isOpen || loading.value) return

  loading.value = true
  try {
    const settings = await getEmailSettings()
    primaryEmail.value = settings.primaryEmail ?? ''
  } catch (error) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : 'Request failed'
    toast.add({ title: 'Could not load email settings', description: String(message), color: 'error' })
  } finally {
    loading.value = false
  }
})

async function save() {
  const email = primaryEmail.value.trim()
  if (!email || !emailIsValid.value || saving.value) return

  saving.value = true
  try {
    const settings = await updatePrimaryEmail(email)
    primaryEmail.value = settings.primaryEmail ?? email
    toast.add({ title: 'Primary email updated', color: 'success' })
    open.value = false
  } catch (error) {
    const message = axios.isAxiosError(error)
      ? (error.response?.data?.message ?? error.message)
      : 'Request failed'
    toast.add({ title: 'Could not update primary email', description: String(message), color: 'error' })
  } finally {
    saving.value = false
  }
}
</script>

<template>
  <USlideover
    v-model:open="open"
    side="right"
    :ui="{ overlay: 'z-[1000]', content: 'z-[1001]', body: 'p-4 sm:p-6' }"
    title="Set Primary Email"
    description="Choose where sales reports should be sent."
  >
    <template #body>
      <form class="space-y-5" @submit.prevent="save">
        <div class="rounded-md bg-elevated px-3 py-2 text-sm text-muted">
          Sales reports will be sent to this address when you use the email action.
        </div>
        <UFormField label="Primary email" required :error="primaryEmail && !emailIsValid ? 'Enter a valid email address.' : undefined">
          <UInput
            v-model="primaryEmail"
            type="email"
            placeholder="you@example.com"
            autocomplete="email"
            required
            class="w-full"
            :loading="loading"
          />
        </UFormField>
        <div class="flex justify-end gap-2 border-t border-default pt-4">
          <UButton type="button" label="Cancel" color="neutral" variant="outline" @click="open = false" />
          <UButton type="submit" label="Save email" icon="i-lucide-save" :loading="saving" :disabled="!emailIsValid || loading" />
        </div>
      </form>
    </template>
  </USlideover>
</template>
