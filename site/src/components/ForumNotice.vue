<template>
  <!-- What the forum could not read from GitHub, why, and the ways on. -->
  <section class="card p-4 border-coral/40" role="status">
    <div class="flex items-start gap-3">
      <span class="i-carbon-warning-alt-filled text-coral text-[18px] shrink-0 mt-0.5" />
      <div class="flex-1 min-w-0 text-sm">
        <div class="font-medium text-coral mb-1">{{ title }}</div>
        <div class="text-warm-600 dark:text-warm-400 break-words">{{ error.message }}</div>
        <div class="flex flex-wrap gap-x-4 gap-y-1 mt-2 text-[12px]">
          <button v-if="error.limited && !auth.signedIn" type="button" class="text-iolite dark:text-iolite-light hover:underline" @click="$emit('sign-in')">Sign in to read on</button>
          <a v-for="link in links" :key="link.href" :href="link.href" target="_blank" rel="noopener noreferrer" class="text-iolite dark:text-iolite-light hover:underline inline-flex items-center gap-1">
            {{ link.label }}
            <span class="i-carbon-launch text-[10px]" />
          </a>
        </div>
      </div>
    </div>
  </section>
</template>

<script setup>
import { useAuthStore } from "@/stores/auth"

defineProps({
  title: { type: String, required: true },
  error: { type: Object, required: true },
  // [{ label, href }]: where the same can be read on GitHub.
  links: { type: Array, default: () => [] },
})
defineEmits(["sign-in"])

const auth = useAuthStore()
</script>
