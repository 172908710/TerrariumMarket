<template>
  <div class="container-page max-w-4xl">
    <router-link :to="{ name: 'forum' }" class="text-[12px] text-warm-500 dark:text-warm-400 hover:text-iolite dark:hover:text-iolite-light inline-flex items-center gap-1 mb-4">
      <span class="i-carbon-arrow-left text-[12px]" />
      Back to Forum
    </router-link>

    <ForumNotice v-for="notice in notices" :key="notice.title" class="mb-6" :title="notice.title" :error="notice.error" :links="[{ label: 'This thread on GitHub', href: githubUrl }]" @sign-in="loginOpen = true" />

    <section v-if="!thread && forum.loadingThread" class="card p-6 text-sm text-warm-500 dark:text-warm-400">Loading…</section>

    <template v-if="thread">
      <!-- Header -->
      <header class="mb-4">
        <h1 class="text-xl sm:text-2xl font-semibold text-warm-800 dark:text-warm-200 mb-2">
          {{ thread.title }}
        </h1>
        <div class="flex items-center gap-3 flex-wrap text-[12px] text-warm-500 dark:text-warm-400">
          <span :class="forumPlace(place).chip">{{ forumPlace(place).label }}</span>
          <span v-if="thread.category" class="chip-warm"> {{ thread.category.emoji }} {{ thread.category.name }} </span>
          <span>by {{ thread.author.login }}</span>
          <span>·</span>
          <span>{{ formatRelative(thread.createdAt) }}</span>
          <span v-if="forum.upvotes[thread.id] > 0" class="inline-flex items-center gap-1">
            <span class="i-carbon-arrow-up text-[12px]" />
            {{ forum.upvotes[thread.id] }}
          </span>
          <span class="inline-flex items-center gap-1">
            <span class="i-carbon-chat text-[12px]" />
            {{ thread.commentCount }}
          </span>
          <a :href="githubUrl" target="_blank" rel="noopener noreferrer" class="hover:text-iolite dark:hover:text-iolite-light inline-flex items-center gap-1">
            <span class="i-carbon-logo-github text-[12px]" />
            GitHub
          </a>
        </div>
      </header>

      <!-- Original post -->
      <article class="card border-l-3 border-l-iolite/50 dark:border-l-iolite-light/40 p-4 sm:p-5 mb-6">
        <div class="flex items-start gap-3">
          <img v-if="thread.author.avatarUrl" :src="thread.author.avatarUrl" alt="" class="w-10 h-10 rounded-full shrink-0" />
          <div class="flex-1 min-w-0">
            <div class="flex items-center gap-2 flex-wrap mb-2 text-[13px]">
              <a :href="thread.author.url" target="_blank" rel="noopener noreferrer" class="font-semibold text-warm-800 dark:text-warm-200 hover:text-iolite dark:hover:text-iolite-light">
                {{ thread.author.login }}
              </a>
              <span class="chip-iolite !text-[10px] !px-1.5">OP</span>
              <span class="text-warm-400 dark:text-warm-500">
                {{ formatRelative(thread.createdAt) }}
              </span>
            </div>
            <MarkdownRenderer :source="thread.body" />
          </div>
        </div>
      </article>

      <!-- Comments -->
      <section v-if="forum.commentsRead && (comments.length > 0 || forum.commentsRead.state !== 'missing')" class="mb-6">
        <h2 class="flex items-center gap-2 text-sm font-semibold text-warm-700 dark:text-warm-300 mb-3">
          <span class="i-carbon-chat text-[14px]" />
          {{ comments.length }} {{ comments.length === 1 ? "comment" : "comments" }}
          <template v-if="replyCount > 0">· {{ replyCount }} {{ replyCount === 1 ? "reply" : "replies" }}</template>
        </h2>

        <div v-if="comments.length === 0" class="card p-8 flex flex-col items-center text-center gap-2">
          <span class="i-carbon-chat text-[28px] text-warm-300 dark:text-warm-600" />
          <p class="text-sm text-warm-500 dark:text-warm-400">No comments yet — be the first to reply.</p>
        </div>

        <div v-else class="flex flex-col gap-3">
          <ThreadComment v-for="c in comments" :key="c.id" :comment="c" :op-login="thread.author.login" :discussion-id="thread.id" @posted="reloadThread" />
        </div>
      </section>

      <!-- New top-level comment -->
      <section class="card p-5">
        <h3 class="section-title">
          {{ auth.signedIn ? "Add a comment" : "Sign in to comment" }}
        </h3>
        <div v-if="!auth.signedIn">
          <button class="btn-primary" @click="loginOpen = true">
            <span class="i-carbon-logo-github text-[14px] mr-1.5" />
            Sign in with GitHub
          </button>
        </div>
        <div v-else>
          <textarea v-model="newBody" class="input-field min-h-[120px] font-mono text-[13px]" placeholder="Markdown welcome." />
          <div v-if="forum.postError" class="text-coral text-[12px] mt-2">
            {{ forum.postError?.message || String(forum.postError) }}
          </div>
          <div class="flex items-center justify-end mt-3">
            <el-button size="small" type="primary" :loading="forum.posting" :disabled="newBody.trim().length < 1" @click="onPostComment"> Post comment </el-button>
          </div>
        </div>
      </section>
    </template>

    <LoginModal :open="loginOpen" @close="loginOpen = false" />
  </div>
</template>

<script setup>
import { computed, onMounted, ref, watch } from "vue"

import ForumNotice from "@/components/ForumNotice.vue"
import MarkdownRenderer from "@/components/MarkdownRenderer.vue"
import LoginModal from "@/components/LoginModal.vue"
import ThreadComment from "@/components/ThreadComment.vue"
import { useForumStore } from "@/stores/forum"
import { useAuthStore } from "@/stores/auth"
import { discussionsUrl, forumPlace } from "@/config"
import { threadKey } from "@/utils/discussions"
import { formatRelative } from "@/utils/time"

const props = defineProps({
  place: { type: String, required: true },
  number: { type: Number, required: true },
})

const forum = useForumStore()
const auth = useAuthStore()

const newBody = ref("")
const loginOpen = ref(false)

const thread = computed(() => (forum.currentThread?.key === threadKey(props.place, props.number) ? forum.currentThread : null))
const comments = computed(() => forum.comments)
const replyCount = computed(() => comments.value.reduce((sum, c) => sum + c.replies.length, 0))
const githubUrl = computed(() => `${discussionsUrl(forumPlace(props.place))}/${props.number}`)

const notices = computed(() => {
  if (forum.loadingThread) return []
  if (!thread.value) return forum.threadError ? [{ title: "This thread could not be loaded", error: forum.threadError }] : []
  const read = forum.commentsRead
  if (!read?.error) return []
  if (read.state === "old") return [{ title: `The comments are shown as they were ${formatRelative(read.readAt)}`, error: read.error }]
  return [{ title: read.state === "partial" ? "Some comments are missing" : "The comments could not be loaded", error: read.error }]
})

function reloadThread() {
  return forum.loadThread(props.place, props.number)
}

onMounted(reloadThread)
watch(() => [props.place, props.number], reloadThread)

async function onPostComment() {
  if (!thread.value?.id) return
  try {
    await forum.postReply({ discussionId: thread.value.id, body: newBody.value.trim() })
    newBody.value = ""
    await reloadThread()
  } catch {
    /* surfaced */
  }
}
</script>
