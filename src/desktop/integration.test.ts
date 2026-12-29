import { expect, test } from 'bun:test'
import { mkdtempSync, readFileSync, rmSync, statSync } from 'node:fs'
import { join } from 'node:path'
import { tmpdir } from 'node:os'
import { stream } from '../main/ai'
import { sync } from '../main/canvas'
import { useCredentials } from '../main/credentials'
import { BACKUP_FORMAT, embedImages, readBackup } from '../shared/backup'
import { writeBackup } from '../main/backup'

const fake = {
  async getKey() { return 'test-only' },
  async getCanvas() { return { url: 'https://example.org', token: 'test-only' } }
}

test('exports an Electron photo and imports the note and profile without legacy URLs', async () => {
  const dir = mkdtempSync(join(tmpdir(), 'scholar-backup-'))
  try {
    const url = 'sb-asset://img/58053223-485b-471b-8882-377411a807b0.jpg'
    const tables = { kv: [{ key: 'onboarded', value: true }], notes: [{ id: 'n1', markdown: '![](' + url + ')' }] }
    const raw = JSON.stringify({ format: BACKUP_FORMAT, tables })
    const text = await embedImages(raw, async () => 'data:image/jpeg;base64,AAAA')
    const path = join(dir, await writeBackup(dir, text))
    const actual = readBackup(readFileSync(path, 'utf8'), ['notes', 'kv'])
    expect(actual.tables.notes[0].markdown).toBe('![](data:image/jpeg;base64,AAAA)')
    expect(actual.tables.kv).toEqual(tables.kv)
    if (process.platform !== 'win32') expect(statSync(path).mode & 0o077).toBe(0)
    expect(() => readBackup(text, ['notes', 'tasks'])).toThrow()
    expect(() => readBackup(text.replace('scholar-board/1', 'unknown'), ['notes', 'kv'])).toThrow()
  } finally { rmSync(dir, { recursive: true }) }
})

test('Canvas sync follows relative links and loads current course groups', async () => {
  useCredentials(fake)
  const original = globalThis.fetch
  const calls: string[] = []
  try {
    globalThis.fetch = (async (input: string) => {
      const url = new URL(input)
      calls.push(url.pathname)
      if (url.pathname.endsWith('/self')) return Response.json({ id: 5, name: 'Example' })
      if (url.pathname.endsWith('/assignment_groups')) return Response.json([{ id: 3, assignments: [] }])
      if (url.searchParams.has('page')) return Response.json([])
      return Response.json([{ id: 2, name: 'Calculus', term: { name: '2026-2027' } }],
        { headers: { link: '</api/v1/courses?page=2>; rel="next"' } })
    }) as unknown as typeof fetch
    const result = await sync()
    expect(result).toMatchObject({ ok: true, data: { profile: { name: 'Example' }, groups: { 2: [{ id: 3 }] } } })
    expect(calls).toHaveLength(4)
  } finally { globalThis.fetch = original }
})

test('Canvas refuses pagination to another origin before a second fetch', async () => {
  useCredentials(fake)
  const original = globalThis.fetch
  let count = 0
  try {
    globalThis.fetch = (async () => {
      count++
      return Response.json([], { headers: { link: '<https://other.example/next>; rel="next"' } })
    }) as unknown as typeof fetch
    expect(await sync()).toMatchObject({ ok: false })
    expect(count).toBe(1)
  } finally { globalThis.fetch = original }
})

test('native AI stream reassembles split UTF-8 and the final unterminated event', async () => {
  useCredentials(fake)
  const original = globalThis.fetch
  const values: string[] = []
  try {
    const data = ['笔', '记'].map(content => 'data: ' + JSON.stringify({ choices: [{ delta: { content } }] })).join('\r\n')
    const body = new ReadableStream({
      start(controller) {
        for (const byte of new TextEncoder().encode(data)) controller.enqueue(new Uint8Array([byte]))
        controller.close()
      }
    })
    globalThis.fetch = (async () => new Response(body)) as unknown as typeof fetch
    expect(await stream('local', { messages: [] }, d => values.push(d))).toEqual({ ok: true, data: '笔记' })
    expect(values).toEqual(['笔', '记'])
  } finally { globalThis.fetch = original }
})
