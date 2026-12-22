import { computed, ref } from 'vue'
import { getDeviceDropdownOptions } from '@/api/generalCustomerApi'

const deviceModels = ref<string[]>([])
const deviceNames = ref<string[]>([])
let loadingPromise: Promise<void> | null = null

async function loadDeviceDropdownOptions(force = false) {
  if (!force && (deviceModels.value.length || deviceNames.value.length)) return
  if (!force && loadingPromise) return loadingPromise

  loadingPromise = getDeviceDropdownOptions()
    .then((options) => {
      deviceModels.value = options.deviceModels
      deviceNames.value = options.deviceNames
    })
    .finally(() => {
      loadingPromise = null
    })

  return loadingPromise
}

export function useDeviceDropdownOptions() {
  return {
    deviceModelOptions: computed(() => deviceModels.value),
    deviceNameOptions: computed(() => deviceNames.value),
    loadDeviceDropdownOptions,
  }
}
