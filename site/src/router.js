import { createRouter, createWebHashHistory } from "vue-router"

import { FORUM_PLACES, REGISTRY_REPO } from "@/config"

const placeKeys = FORUM_PLACES.map((place) => place.key).join("|")

// The place of an address without one, /forum/<number>.
const defaultPlace = FORUM_PLACES.find((place) => place.repo === REGISTRY_REPO) || FORUM_PLACES[0]

// Hash routing — works on Cloudflare Pages without any
// rewrite-rule wrangling for deep links to /p/<name> etc.
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: "/", name: "browse", component: () => import("@/pages/Browse.vue") },
    {
      path: "/p/:name",
      name: "package",
      component: () => import("@/pages/PackageDetail.vue"),
      props: true,
    },
    { path: "/submit", name: "submit", component: () => import("@/pages/Submit.vue") },
    { path: "/forum", name: "forum", component: () => import("@/pages/Forum.vue") },
    {
      path: `/forum/:place(${placeKeys})/:number(\\d+)`,
      name: "forum-thread",
      component: () => import("@/pages/ForumThread.vue"),
      props: (route) => ({ place: route.params.place, number: Number(route.params.number) }),
    },
    {
      path: "/forum/:number(\\d+)",
      redirect: (to) => ({
        name: "forum-thread",
        params: { place: defaultPlace.key, number: to.params.number },
      }),
    },
    { path: "/forum/:pathMatch(.*)*", redirect: { name: "forum" } },
    { path: "/account", name: "account", component: () => import("@/pages/Account.vue") },
    { path: "/about", name: "about", component: () => import("@/pages/About.vue") },
    { path: "/:pathMatch(.*)*", redirect: { name: "browse" } },
  ],
  scrollBehavior() {
    return { top: 0 }
  },
})

export default router
