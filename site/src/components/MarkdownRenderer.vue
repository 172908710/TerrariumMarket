<template>
  <div class="markdown-body" v-html="rendered" />
</template>

<script setup>
import { computed } from "vue"
import { marked } from "marked"
import DOMPurify from "dompurify"

// Configure marked once at module load.
marked.use({
  gfm: true,
  breaks: false,
  pedantic: false,
})

const props = defineProps({
  source: { type: String, default: "" },
})

const rendered = computed(() => {
  if (!props.source) return ""
  const raw = marked.parse(props.source)
  // The text comes from strangers.  DOMPurify removes scripts, event
  // handlers and javascript: URLs by itself; forbidden on top is what
  // would let a text restyle the page, lie over it, or show a form.
  return DOMPurify.sanitize(raw, {
    USE_PROFILES: { html: true },
    ADD_ATTR: ["target", "rel"],
    FORBID_TAGS: ["style", "form", "button", "select", "textarea", "dialog"],
    FORBID_ATTR: ["style", "class", "id", "name", "autoplay", "popover"],
  })
})
</script>
