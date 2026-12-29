export const BACKUP_FORMAT = 'scholar-board/1'

export interface Backup {
  format: typeof BACKUP_FORMAT
  tables: Record<string, Record<string, unknown>[]>
}

export function readBackup(text: string, expectedTables: string[]): Backup {
  const backup = JSON.parse(text)
  if (backup?.format !== BACKUP_FORMAT || !backup.tables || typeof backup.tables !== 'object'
      || Object.keys(backup.tables).length !== expectedTables.length) {
    throw new Error('Unsupported backup format')
  }
  for (const name of expectedTables) {
    const rows = backup.tables[name]
    const key = name === 'kv' ? 'key' : 'id'
    if (!Array.isArray(rows)) throw new Error('Missing table ' + name)
    const ids = new Set<string>()
    for (const row of rows) {
      if (typeof row?.[key] !== 'string' || !row[key] || ids.has(row[key]))
        throw new Error('Invalid record in ' + name)
      ids.add(row[key])
    }
  }
  return backup
}

// The old Electron host owns sb-asset URLs. Resolve only its generated filenames.
export async function embedImages(text: string, resolve: (name: string) => Promise<string>): Promise<string> {
  const pattern = /sb-asset:\/\/img\/([\da-f-]{36}\.(?:jpe?g|png|gif|webp|avif|bmp|heic|heif))\b/gi
  const images = new Map<string, string>()
  for (const [url, name] of text.matchAll(pattern)) {
    if (!images.has(url)) images.set(url, await resolve(name))
  }
  return text.replace(pattern, url => images.get(url)!)
}
