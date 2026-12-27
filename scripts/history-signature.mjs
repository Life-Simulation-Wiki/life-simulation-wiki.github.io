import { createHash } from 'node:crypto'
import { loadConfig } from '../src/lib/config.mjs'

const config = loadConfig()
const hashes = []
try {
  let continuation = {}
  do {
    const url = new URL(config.apiUrl)
    for (const [key, value] of Object.entries({
      action: 'query',
      list: 'allrevisions',
      arvprop: 'ids|timestamp',
      arvlimit: 'max',
      format: 'json',
      formatversion: '2',
      ...continuation,
    })) url.searchParams.set(key, String(value))
    const response = await fetch(url, {
      headers: { 'user-agent': config.userAgent, accept: 'application/json' },
      signal: AbortSignal.timeout(60_000),
    })
    if (!response.ok) throw new Error('HTTP ' + response.status)
    const data = await response.json()
    for (const entry of data.query?.allrevisions ?? []) {
      for (const revision of entry.revisions ?? []) hashes.push(entry.pageid + ':' + revision.revid + ':' + revision.timestamp)
    }
    continuation = data.continue ?? null
  } while (continuation)
  hashes.sort()
  process.stdout.write(createHash('sha1').update(hashes.join('\n')).digest('hex'))
} catch (error) {
  console.error('history signature failed: ' + error.message)
  process.stdout.write('fallback-' + (process.env.GITHUB_RUN_ID || Date.now()))
}
