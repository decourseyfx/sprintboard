// Parse a pasted Jira epic into { key, url, summary }.
//
// Jira clipboard payloads vary by where you copy from:
//   - "Copy link" / pasting a URL:   https://acme.atlassian.net/browse/MLI-241
//   - A smart link (rich text):      <a href=".../browse/MLI-241">MLI-241 New Backend</a>
//   - Plain issue reference:         "MLI-241 New Backend"  or  "MLI-241: New Backend"
// We extract whatever is present; a link is included only when a URL is found.

export interface JiraEpic {
  key: string
  url: string | null
  summary: string
}

// Issue keys look like ABC-123 / MLI-241 (project key is uppercase letters/digits).
const KEY_RE = /\b([A-Z][A-Z0-9]{1,9}-\d+)\b/
const URL_RE = /https?:\/\/[^\s"'<>]+\/browse\/[A-Z][A-Z0-9]{1,9}-\d+[^\s"'<>]*/i

export function parseJiraEpic(plain: string, html?: string): JiraEpic | null {
  const text = (plain || '').trim()

  // 1. URL — prefer one in the plain text, else an href in the pasted HTML.
  let url: string | null = text.match(URL_RE)?.[0] ?? null
  if (!url && html) {
    const href = html.match(
      /href=["'](https?:\/\/[^"']+\/browse\/[A-Z][A-Z0-9]{1,9}-\d+[^"']*)["']/i,
    )
    if (href) url = href[1]
  }

  // 2. Key — prefer extracting from the URL, else from the text, else from HTML.
  let key: string | null = url?.match(/\/browse\/([A-Z][A-Z0-9]{1,9}-\d+)/i)?.[1] ?? null
  if (!key) key = text.match(KEY_RE)?.[1] ?? null
  if (!key && html) key = html.replace(/<[^>]+>/g, ' ').match(KEY_RE)?.[1] ?? null
  if (!key) return null // not a Jira paste — let the input handle it normally
  key = key.toUpperCase()

  // 3. Summary — the epic name. Jira puts it in different places depending on the
  //    copy source, so we try several candidates and take the first that yields
  //    real words (not just the key or a URL).
  const clean = (s: string) =>
    s
      // drop the URL and the key (with any surrounding brackets)
      .replace(URL_RE, ' ')
      .replace(new RegExp(`\\[?${key}\\]?`, 'gi'), ' ')
      // smart-link / browser titles often trail with " - Jira" / " | Jira"
      .replace(/\s*[-–—|]\s*(jira|atlassian)\b.*$/i, '')
      // collapse whitespace and trim leftover separators
      .replace(/\s+/g, ' ')
      .replace(/^[\s:|\-–—\][]+/, '')
      .replace(/[\s:|\-–—\][]+$/, '')
      .trim()

  const htmlToText = (h: string) =>
    h
      .replace(/<style[\s\S]*?<\/style>/gi, ' ')
      .replace(/<[^>]+>/g, ' ')
      .replace(/&nbsp;/gi, ' ')
      .replace(/&amp;/gi, '&')

  const candidates: string[] = []
  candidates.push(clean(text)) // plain text after removing key/url
  if (html) {
    const anchor = html.match(/<a\b[^>]*>([\s\S]*?)<\/a>/i)
    if (anchor) candidates.push(clean(htmlToText(anchor[1]))) // smart-link label
    // Some smart links keep the summary only in a title=/aria-label= attribute.
    for (const m of html.matchAll(/(?:title|aria-label)=["']([^"']+)["']/gi)) {
      candidates.push(clean(m[1]))
    }
    candidates.push(clean(htmlToText(html))) // any other visible text
  }

  // First candidate that actually contains letters wins; else no name.
  const summary = candidates.find((c) => /[A-Za-z]/.test(c)) ?? ''

  return { key, url, summary }
}
