<template>
  <div class="container-page">
    <header class="mb-6 flex flex-col sm:flex-row sm:items-end sm:justify-between gap-3">
      <div>
        <h1 class="text-2xl font-semibold text-warm-800 dark:text-warm-200 mb-1">Forum</h1>
        <p class="text-[13px] text-warm-500 dark:text-warm-400">
          The GitHub Discussions of
          <template v-for="(place, i) in FORUM_PLACES" :key="place.key"
            ><template v-if="i > 0">{{ i === FORUM_PLACES.length - 1 ? " and " : ", " }}</template
            ><a :href="discussionsUrl(place)" target="_blank" rel="noopener noreferrer" class="text-iolite dark:text-iolite-light hover:underline">{{ place.repo }}</a></template
          >
          in one place. Reading is open to everyone; posting requires a GitHub sign-in.
        </p>
      </div>

      <button class="btn-primary inline-flex items-center" @click="onNewThread">
        <span class="i-carbon-add text-[14px] mr-1.5" />
        New thread
      </button>
    </header>

    <!-- Filters: the place, then the category -->
    <section class="flex flex-col sm:flex-row sm:flex-wrap sm:items-center gap-x-4 gap-y-3 mb-5">
      <div class="flex flex-wrap gap-2" role="group" aria-label="Place">
        <button type="button" class="chip" :class="filterClass(!forum.placeFilter)" :aria-pressed="!forum.placeFilter" @click="forum.setPlaceFilter(null)">All</button>
        <button v-for="place in FORUM_PLACES" :key="place.key" type="button" class="chip" :class="filterClass(forum.placeFilter === place.key)" :aria-pressed="forum.placeFilter === place.key" @click="forum.setPlaceFilter(place.key)">{{ place.label }}</button>
      </div>
      <div v-if="forum.categories.length > 0" class="hidden sm:block w-px h-4 bg-warm-200 dark:bg-warm-700" aria-hidden="true" />
      <div v-if="forum.categories.length > 0" class="flex flex-wrap gap-2" role="group" aria-label="Category">
        <button type="button" class="chip" :class="filterClass(!forum.categoryFilter)" :aria-pressed="!forum.categoryFilter" @click="forum.setCategoryFilter(null)">All categories</button>
        <button v-for="cat in forum.categories" :key="cat.slug" type="button" class="chip" :class="filterClass(forum.categoryFilter === cat.slug)" :aria-pressed="forum.categoryFilter === cat.slug" @click="forum.setCategoryFilter(cat.slug)">
          <span v-if="cat.emoji">{{ cat.emoji }}</span>
          {{ cat.name }}
        </button>
      </div>
    </section>

    <!-- What could not be read -->
    <ForumNotice v-for="notice in notices" :key="notice.title" class="mb-5" :title="notice.title" :error="notice.error" :links="notice.links" @sign-in="loginOpen = true" />

    <!-- Loading skeleton -->
    <section v-if="forum.loadingList && forum.matchingThreads.length === 0" class="flex flex-col gap-2">
      <div v-for="i in 5" :key="i" class="card p-4 flex items-center gap-3 animate-pulse">
        <div class="w-10 h-10 rounded-full bg-warm-200 dark:bg-warm-800" />
        <div class="flex-1 space-y-2">
          <div class="h-4 w-3/4 bg-warm-200 dark:bg-warm-800 rounded" />
          <div class="h-3 w-1/3 bg-warm-200 dark:bg-warm-800 rounded" />
        </div>
      </div>
    </section>

    <!-- Empty: only when everything asked for was read -->
    <section v-else-if="forum.matchingThreads.length === 0 && notices.length === 0" class="card p-12 flex flex-col items-center text-center gap-3">
      <span class="i-carbon-chat text-[40px] text-warm-400 dark:text-warm-600" />
      <h3 class="text-base font-semibold text-warm-700 dark:text-warm-300">No threads yet</h3>
      <p class="text-sm text-warm-500 dark:text-warm-400">Be the first to start a discussion.</p>
      <button class="btn-primary mt-2" @click="onNewThread">
        <span class="i-carbon-add text-[14px] mr-1.5" />
        New thread
      </button>
    </section>

    <!-- Thread list -->
    <section v-else class="flex flex-col gap-2">
      <router-link v-for="t in forum.shownThreads" :key="t.key" :to="{ name: 'forum-thread', params: { place: t.place, number: t.number } }" class="card-hover p-4 flex items-start gap-3 no-underline">
        <img v-if="t.author.avatarUrl" :src="t.author.avatarUrl" alt="" class="w-9 h-9 rounded-full shrink-0" />
        <div class="flex-1 min-w-0">
          <div class="flex items-center gap-2 flex-wrap">
            <h3 class="font-medium text-warm-800 dark:text-warm-200 truncate">
              {{ t.title }}
            </h3>
            <span :class="forumPlace(t.place).chip">{{ forumPlace(t.place).label }}</span>
            <span v-if="t.category" class="chip-warm"> {{ t.category.emoji }} {{ t.category.name }} </span>
          </div>
          <div class="text-[12px] text-warm-500 dark:text-warm-400 mt-1 flex items-center gap-3 flex-wrap">
            <span>by {{ t.author.login }}</span>
            <span>·</span>
            <span>{{ formatRelative(t.updatedAt) }}</span>
            <span v-if="t.commentCount">·</span>
            <span v-if="t.commentCount" class="inline-flex items-center gap-1">
              <span class="i-carbon-chat text-[12px]" />
              {{ t.commentCount }}
            </span>
            <span v-if="forum.upvotes[t.id] > 0">·</span>
            <span v-if="forum.upvotes[t.id] > 0" class="inline-flex items-center gap-1">
              <span class="i-carbon-arrow-up text-[12px]" />
              {{ forum.upvotes[t.id] }}
            </span>
          </div>
        </div>
      </router-link>

      <button v-if="forum.hasMore" class="btn-secondary mt-2 mx-auto !py-1.5" @click="forum.showMore">Load more</button>
    </section>

    <!-- New thread modal -->
    <el-dialog v-model="newOpen" title="New thread" width="640px" align-center :close-on-click-modal="false">
      <div v-if="!auth.signedIn" class="text-sm text-warm-600 dark:text-warm-400 mb-4">Sign in with GitHub to post.</div>
      <div v-else class="flex flex-col gap-3">
        <label class="flex flex-col gap-1">
          <span class="text-[12px] font-medium text-warm-600 dark:text-warm-400"> Where </span>
          <select v-model="newForm.place" class="input-field cursor-pointer">
            <option v-for="place in FORUM_PLACES" :key="place.key" :value="place.key">{{ place.label }}</option>
          </select>
          <span class="text-[12px] text-warm-500 dark:text-warm-400">{{ forumPlace(newForm.place).purpose }}</span>
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-[12px] font-medium text-warm-600 dark:text-warm-400"> Category </span>
          <select v-model="newForm.categoryId" class="input-field cursor-pointer" :disabled="newCategories.length === 0">
            <option v-for="c in newCategories" :key="c.id" :value="c.id">{{ c.emoji }} {{ c.name }}</option>
          </select>
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-[12px] font-medium text-warm-600 dark:text-warm-400">Title</span>
          <input v-model="newForm.title" type="text" class="input-field" />
        </label>
        <label class="flex flex-col gap-1">
          <span class="text-[12px] font-medium text-warm-600 dark:text-warm-400"> Body (markdown) </span>
          <textarea v-model="newForm.body" class="input-field min-h-[160px] font-mono text-[13px]" placeholder="Use markdown — links, code, lists all welcome." />
        </label>
        <div v-if="forum.postError" class="text-coral text-[12px]">
          {{ forum.postError?.message || String(forum.postError) }}
        </div>
      </div>

      <template #footer>
        <el-button size="small" @click="newOpen = false">Cancel</el-button>
        <el-button
          v-if="!auth.signedIn"
          size="small"
          type="primary"
          @click="
            () => {
              newOpen = false
              loginOpen = true
            }
          "
        >
          Sign in
        </el-button>
        <el-button v-else size="small" type="primary" :loading="forum.posting" :disabled="!canPost" @click="onPostNewThread"> Post </el-button>
      </template>
    </el-dialog>

    <LoginModal :open="loginOpen" @close="loginOpen = false" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue"
import { useRouter } from "vue-router"

import ForumNotice from "@/components/ForumNotice.vue"
import LoginModal from "@/components/LoginModal.vue"
import { useForumStore } from "@/stores/forum"
import { useAuthStore } from "@/stores/auth"
import { FORUM_PLACES, discussionsUrl, forumPlace } from "@/config"
import { formatRelative } from "@/utils/time"

const forum = useForumStore()
const auth = useAuthStore()
const router = useRouter()

const newOpen = ref(false)
const loginOpen = ref(false)
const newForm = ref({ place: FORUM_PLACES[0].key, categoryId: "", title: "", body: "" })

const newCategories = computed(() => forum.postTargets[newForm.value.place]?.categories || [])
const canPost = computed(() => newForm.value.categoryId && newForm.value.title.trim().length >= 3 && newForm.value.body.trim().length >= 10)

// One notice for all places that have the same thing wrong with them.
const notices = computed(() => {
  const byKind = new Map()
  for (const problem of forum.listProblems) {
    if (forum.placeFilter && forum.placeFilter !== problem.place.key) continue
    const kind = `${problem.state} ${problem.error.message}`
    byKind.set(kind, [...(byKind.get(kind) || []), problem])
  }
  return [...byKind.values()].map((problems) => ({
    title: noticeTitle(problems),
    error: problems[0].error,
    links: problems.map(({ place }) => ({ label: `${place.label} on GitHub`, href: discussionsUrl(place) })),
  }))
})

function noticeTitle(problems) {
  const names = problems.map(({ place }) => place.label).join(" and ")
  switch (problems[0].state) {
    case "old":
      return `The threads of ${names} are shown as they were ${formatRelative(Math.min(...problems.map((p) => p.readAt)))}`
    case "partial":
      return `Some threads of ${names} are missing`
    default:
      return `The threads of ${names} are missing`
  }
}

function filterClass(chosen) {
  return chosen ? "chip-iolite" : "chip-warm hover:bg-warm-200 dark:hover:bg-warm-700"
}

onMounted(forum.loadThreads)

// The categories are those of the chosen place; "General" is the first choice.
watch(newCategories, (list) => {
  newForm.value.categoryId = (list.find((c) => c.slug === "general") || list[0])?.id || ""
})
watch(
  () => [newOpen.value, newForm.value.place],
  ([open, place]) => {
    if (open) forum.loadPostTarget(place)
  },
)

function onNewThread() {
  if (!auth.signedIn) {
    loginOpen.value = true
    return
  }
  if (forum.placeFilter) newForm.value.place = forum.placeFilter
  newOpen.value = true
}

async function onPostNewThread() {
  const { place, categoryId, title, body } = newForm.value
  try {
    const number = await forum.postNewThread({ place, categoryId, title: title.trim(), body: body.trim() })
    newOpen.value = false
    newForm.value = { ...newForm.value, title: "", body: "" }
    router.push({ name: "forum-thread", params: { place, number } })
  } catch {
    /* error surfaced via forum.postError */
  }
}
</script>
