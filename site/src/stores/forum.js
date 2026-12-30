import { defineStore } from "pinia"
import { computed, ref } from "vue"
import { graphql } from "@octokit/graphql"

import { FORUM_PLACES, forumPlace } from "@/config"
import { useAuthStore } from "@/stores/auth"
import { threadKey, toCategory, toCommentTree, toThread } from "@/utils/discussions"
import { readGithub } from "@/utils/github"

/**
 * The forum: the GitHub Discussions of every place in FORUM_PLACES.
 *
 * Reading goes through GitHub's REST API, which needs no sign-in.
 * Writing, and the upvotes, exist only in its GraphQL API, which needs
 * the token of the auth store (scope public_repo).
 *
 * The REST list comes oldest first and cannot be sorted, so each place
 * is read whole (100 discussions a request); order, filters and pages
 * are made here.
 */

const PAGE_SIZE = 20

// GraphQL takes at most this many ids in one ``nodes`` query.
const MAX_IDS = 100

const MAY_ANNOUNCE = ["ADMIN", "MAINTAIN"]

const UPVOTES_QUERY = /* GraphQL */ `
  query Upvotes($ids: [ID!]!) {
    nodes(ids: $ids) {
      ... on Discussion {
        id
        upvoteCount
      }
      ... on DiscussionComment {
        id
        upvoteCount
      }
    }
  }
`

const POST_TARGET_QUERY = /* GraphQL */ `
  query PostTarget($owner: String!, $repo: String!) {
    repository(owner: $owner, name: $repo) {
      id
      viewerPermission
      discussionCategories(first: 25) {
        nodes {
          id
          name
          slug
          emoji
        }
      }
    }
  }
`

const ADD_DISCUSSION_MUTATION = /* GraphQL */ `
  mutation AddDiscussion($repositoryId: ID!, $categoryId: ID!, $title: String!, $body: String!) {
    createDiscussion(
      input: { repositoryId: $repositoryId, categoryId: $categoryId, title: $title, body: $body }
    ) {
      discussion {
        number
      }
    }
  }
`

const ADD_COMMENT_MUTATION = /* GraphQL */ `
  mutation AddComment($discussionId: ID!, $body: String!, $replyToId: ID) {
    addDiscussionComment(
      input: { discussionId: $discussionId, body: $body, replyToId: $replyToId }
    ) {
      comment {
        id
      }
    }
  }
`

function discussionsPath(place) {
  return `/repos/${place.owner}/${place.repo}/discussions`
}

/**
 * Whether the user may start a thread in this category: announcements
 * are for maintainers, and a poll can only be made on GitHub itself.
 */
function mayPostIn(category, permission) {
  if (category.slug === "polls") return false
  return category.slug !== "announcements" || MAY_ANNOUNCE.includes(permission)
}

export const useForumStore = defineStore("forum", () => {
  const auth = useAuthStore()

  // List: what was read of each place, by its key.
  const lists = ref({})
  const loadingList = ref(false)
  const placeFilter = ref(null)
  const categoryFilter = ref(null)
  const shownCount = ref(PAGE_SIZE)

  // One thread, with its comments as a tree.
  const currentThread = ref(null)
  const comments = ref([])
  const loadingThread = ref(false)
  const threadError = ref(null)
  const commentsRead = ref(null)

  // Upvotes by node id; known only while signed in.
  const upvotes = ref({})

  // What the user may post to, by the key of the place.
  const postTargets = ref({})

  const posting = ref(false)
  const postError = ref(null)

  function _graphql(query, variables) {
    return graphql(query, {
      ...variables,
      headers: { authorization: `bearer ${auth.token}` },
    })
  }

  // ---- list ----

  const threads = computed(() =>
    Object.values(lists.value)
      .flatMap((list) => list.threads)
      .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
  )

  const threadsOfPlace = computed(() =>
    threads.value.filter((t) => !placeFilter.value || t.place === placeFilter.value),
  )

  const categories = computed(() => {
    const bySlug = new Map()
    for (const { category } of threadsOfPlace.value) {
      if (category && !bySlug.has(category.slug)) bySlug.set(category.slug, category)
    }
    return [...bySlug.values()].sort((a, b) => a.name.localeCompare(b.name))
  })

  const matchingThreads = computed(() =>
    threadsOfPlace.value.filter(
      (t) => !categoryFilter.value || t.category?.slug === categoryFilter.value,
    ),
  )

  const shownThreads = computed(() => matchingThreads.value.slice(0, shownCount.value))
  const hasMore = computed(() => matchingThreads.value.length > shownCount.value)

  // The places that were not read whole and new, each with its reason.
  const listProblems = computed(() =>
    FORUM_PLACES.filter((place) => lists.value[place.key]?.error).map((place) => {
      const { state, error, readAt } = lists.value[place.key]
      return { place, state, error, readAt }
    }),
  )

  function setPlaceFilter(key) {
    placeFilter.value = key
    shownCount.value = PAGE_SIZE
    dropUnknownCategory()
  }

  // A category is chosen only as long as there is a chip for it.
  function dropUnknownCategory() {
    if (!categories.value.some((c) => c.slug === categoryFilter.value)) categoryFilter.value = null
  }

  function setCategoryFilter(slug) {
    categoryFilter.value = slug
    shownCount.value = PAGE_SIZE
  }

  function showMore() {
    shownCount.value += PAGE_SIZE
  }

  async function loadThreads() {
    if (loadingList.value) return
    loadingList.value = true
    const read = await Promise.all(
      FORUM_PLACES.map(async (place) => {
        const { items, ...outcome } = await readGithub(discussionsPath(place), auth.token)
        return [place.key, { ...outcome, threads: items.map((raw) => toThread(raw, place.key)) }]
      }),
    )
    lists.value = Object.fromEntries(read)
    dropUnknownCategory()
    loadingList.value = false
    loadUpvotes(threads.value.map((t) => t.id))
  }

  // ---- one thread ----

  let lastRequest = 0

  async function loadThread(placeKey, number) {
    const request = ++lastRequest
    const key = threadKey(placeKey, number)
    const path = `${discussionsPath(forumPlace(placeKey))}/${number}`
    if (currentThread.value?.key !== key) {
      currentThread.value = null
      comments.value = []
      commentsRead.value = null
    }
    threadError.value = null
    loadingThread.value = true

    // The list holds the whole first post: a visitor saves a request.
    const listed = auth.token ? null : threads.value.find((t) => t.key === key)
    const [head, replies] = await Promise.all([
      listed ? { items: [], error: null } : readGithub(path, auth.token),
      readGithub(`${path}/comments`, auth.token),
    ])
    if (request !== lastRequest) return

    const thread = listed || (head.items.length ? toThread(head.items[0], placeKey) : null)
    loadingThread.value = false
    threadError.value = head.error
    if (!thread) return
    currentThread.value = thread
    // Comments on the page stay when reading them again fails.
    if (replies.state !== "missing" || comments.value.length === 0) {
      comments.value = toCommentTree(replies.items, thread.answerUrl)
    }
    commentsRead.value = replies
    loadUpvotes([thread.id, ...replies.items.map((raw) => raw.node_id)])
  }

  // ---- upvotes ----

  async function loadUpvotes(ids) {
    if (!auth.token) return
    for (let i = 0; i < ids.length; i += MAX_IDS) {
      try {
        const data = await _graphql(UPVOTES_QUERY, { ids: ids.slice(i, i + MAX_IDS) })
        const counts = data.nodes.filter(Boolean).map((node) => [node.id, node.upvoteCount])
        upvotes.value = { ...upvotes.value, ...Object.fromEntries(counts) }
      } catch {
        return // the forum reads the same without them
      }
    }
  }

  // ---- writing ----

  async function loadPostTarget(placeKey) {
    postError.value = null
    if (postTargets.value[placeKey]) return
    const { owner, repo } = forumPlace(placeKey)
    try {
      const { repository } = await _graphql(POST_TARGET_QUERY, { owner, repo })
      postTargets.value = {
        ...postTargets.value,
        [placeKey]: {
          repositoryId: repository.id,
          categories: repository.discussionCategories.nodes
            .filter((category) => mayPostIn(category, repository.viewerPermission))
            .map((category) => ({ id: category.id, ...toCategory(category) })),
        },
      }
    } catch (err) {
      postError.value = err
    }
  }

  async function _post(query, variables) {
    posting.value = true
    postError.value = null
    try {
      return await _graphql(query, variables)
    } catch (err) {
      postError.value = err
      throw err
    } finally {
      posting.value = false
    }
  }

  async function postNewThread({ place, categoryId, title, body }) {
    const { repositoryId } = postTargets.value[place]
    const data = await _post(ADD_DISCUSSION_MUTATION, { repositoryId, categoryId, title, body })
    return data.createDiscussion.discussion.number
  }

  async function postReply({ discussionId, body, replyToId = null }) {
    await _post(ADD_COMMENT_MUTATION, { discussionId, body, replyToId })
  }

  return {
    // list
    loadingList,
    placeFilter,
    categoryFilter,
    categories,
    matchingThreads,
    shownThreads,
    hasMore,
    listProblems,
    setPlaceFilter,
    setCategoryFilter,
    showMore,
    loadThreads,
    // thread
    currentThread,
    comments,
    loadingThread,
    threadError,
    commentsRead,
    loadThread,
    upvotes,
    // writing
    postTargets,
    posting,
    postError,
    loadPostTarget,
    postNewThread,
    postReply,
  }
})
