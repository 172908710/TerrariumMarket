/**
 * Public data of GitHub's REST API, readable without a sign-in.
 *
 * GitHub answers a visitor 60 times an hour per network address and a
 * signed-in user 5000 times.  Every answer is therefore kept in
 * localStorage: a visitor is served the kept one while it is fresh,
 * and anybody gets it when GitHub does not answer.
 */

const API = "https://api.github.com"
const CACHE_PREFIX = "terrariummarket:gh:"
const FRESH_MS = 5 * 60 * 1000
const KEEP_MS = 24 * 60 * 60 * 1000
const TIMEOUT_MS = 15 * 1000

export class GithubError extends Error {
  constructor(message, { status = 0, limited = false } = {}) {
    super(message)
    this.status = status
    this.limited = limited
  }
}

/**
 * Read every page of ``path``.  Never throws: ``error`` says what went
 * wrong and ``state`` what that means for ``items``:
 *
 *   ok       everything, as GitHub has it now
 *   old      everything, as it was at ``readAt``
 *   partial  only the first pages
 *   missing  nothing
 */
export async function readGithub(path, token = "") {
  const items = []
  let state = "ok"
  let error = null
  let readAt = Date.now()
  let url = `${API}${path}?per_page=100`
  while (url) {
    try {
      const page = await readPage(url, token)
      items.push(...(Array.isArray(page.data) ? page.data : [page.data]))
      readAt = Math.min(readAt, page.readAt)
      if (page.error) {
        state = "old"
        error = page.error
      }
      url = page.next
    } catch (err) {
      state = items.length > 0 ? "partial" : "missing"
      error = err
      url = null
    }
  }
  return { items, state, error, readAt }
}

async function readPage(url, token) {
  const kept = loadKept(url)
  if (kept && !token && Date.now() - kept.readAt < FRESH_MS) return kept
  try {
    const page = await fetchPage(url, token)
    keep(url, page)
    return page
  } catch (error) {
    // What GitHub says is not there is not shown from the cache.
    if (kept && ![404, 410].includes(error.status)) return { ...kept, error }
    throw error
  }
}

async function fetchPage(url, token) {
  const headers = { Accept: "application/vnd.github+json" }
  if (token) headers.Authorization = `Bearer ${token}`
  let resp
  try {
    resp = await fetch(url, {
      headers,
      cache: "no-cache",
      signal: AbortSignal.timeout(TIMEOUT_MS),
    })
  } catch {
    throw new GithubError("GitHub could not be reached.")
  }
  // A token that no longer holds does not stand in the way of reading.
  if (resp.status === 401 && token) return fetchPage(url, "")
  if (!resp.ok) throw await answerToError(resp, token)
  try {
    return { data: await resp.json(), next: nextPage(resp), readAt: Date.now() }
  } catch {
    throw new GithubError("GitHub's answer could not be read.")
  }
}

async function answerToError(resp, token) {
  const { status, headers } = resp
  const limited = status === 429 || (status === 403 && headers.get("x-ratelimit-remaining") === "0")
  if (limited) {
    const reset = Number(headers.get("x-ratelimit-reset"))
    const again = reset
      ? `Reading works again at ${formatClock(reset * 1000)}.`
      : "Try again later."
    return new GithubError(
      token
        ? `Your account has used up its GitHub requests for this hour. ${again}`
        : `Without a sign-in GitHub allows only 60 requests an hour from one network, and yours are used up. ${again}`,
      { status, limited },
    )
  }
  if (status === 404 || status === 410) {
    return new GithubError("GitHub has nothing at this address.", { status })
  }
  let message = ""
  try {
    message = (await resp.json()).message || ""
  } catch {
    /* the status says enough */
  }
  return new GithubError(`GitHub answered with ${status}${message ? `: ${message}` : "."}`, {
    status,
  })
}

function nextPage(resp) {
  const match = (resp.headers.get("link") || "").match(/<([^>]+)>;\s*rel="next"/)
  return match && match[1].startsWith(`${API}/`) ? match[1] : null
}

function formatClock(ms) {
  return new Date(ms).toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit" })
}

function loadKept(url) {
  try {
    const kept = JSON.parse(localStorage.getItem(CACHE_PREFIX + url))
    return kept && Date.now() - kept.readAt < KEEP_MS ? kept : null
  } catch {
    return null
  }
}

function keep(url, page) {
  try {
    dropExpired()
    localStorage.setItem(CACHE_PREFIX + url, JSON.stringify(page))
  } catch {
    /* no storage, or it is full: the next visit reads again */
  }
}

function dropExpired() {
  for (const key of Object.keys(localStorage)) {
    if (key.startsWith(CACHE_PREFIX) && !loadKept(key.slice(CACHE_PREFIX.length))) {
      localStorage.removeItem(key)
    }
  }
}
