/**
 * GitHub's REST answers about Discussions, as the forum shows them.
 */

// GitHub names the emoji of a category by shortcode.  These are the
// ones of its default categories.
const CATEGORY_EMOJI = {
  ":mega:": "📣",
  ":speech_balloon:": "💬",
  ":bulb:": "💡",
  ":ballot_box:": "🗳️",
  ":pray:": "🙏",
  ":raised_hands:": "🙌",
}

export function toCategory(raw) {
  return { slug: raw.slug, name: raw.name, emoji: CATEGORY_EMOJI[raw.emoji] || "" }
}

// GitHub shows what a deleted account wrote under the name "ghost".
function toAuthor(user) {
  return {
    login: user?.login || "ghost",
    avatarUrl: user?.avatar_url || "",
    url: user?.html_url || "https://github.com/ghost",
  }
}

export function threadKey(place, number) {
  return `${place}/${number}`
}

export function toThread(raw, place) {
  return {
    key: threadKey(place, raw.number),
    id: raw.node_id,
    place,
    number: raw.number,
    title: raw.title,
    body: raw.body || "",
    url: raw.html_url,
    answerUrl: raw.answer_html_url || "",
    createdAt: raw.created_at,
    updatedAt: raw.updated_at,
    commentCount: raw.comments,
    category: raw.category ? toCategory(raw.category) : null,
    author: toAuthor(raw.user),
  }
}

/**
 * The flat list of comments as a tree: each comment holds its answers
 * in ``replies``.  One whose parent is gone stands at the top.
 */
export function toCommentTree(rawComments, answerUrl) {
  const byId = new Map(
    rawComments.map((raw) => [
      raw.id,
      {
        id: raw.node_id,
        body: raw.body || "",
        createdAt: raw.created_at,
        author: toAuthor(raw.user),
        isAnswer: Boolean(answerUrl) && raw.html_url === answerUrl,
        replies: [],
      },
    ]),
  )
  const top = []
  for (const raw of rawComments) {
    const siblings = byId.get(raw.parent_id)?.replies || top
    siblings.push(byId.get(raw.id))
  }
  return top
}
