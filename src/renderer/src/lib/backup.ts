import { BACKUP_FORMAT, readBackup } from '@shared/backup'
import { db } from './db'

export async function saveProfile(): Promise<string | null> {
  const tables = await db.transaction('r', db.tables, async () => {
    const data: Record<string, unknown[]> = {}
    for (const table of db.tables) data[table.name] = await table.toArray()
    return data
  })
  return window.api.backup.save(JSON.stringify({ format: BACKUP_FORMAT, tables }))
}

export async function restoreProfile(file: File): Promise<void> {
  const backup = readBackup(await file.text(), db.tables.map(t => t.name))
  if (!backup.tables.kv.some(row => row.key === 'onboarded' && row.value === true))
    throw new Error('Backup has no completed profile')
  await db.transaction('rw', db.tables, async () => {
    // An existing profile must never be replaced, even if another window
    // completed onboarding while the file picker was open.
    for (const table of db.tables) {
      if (await table.count()) throw new Error('Import needs an empty profile')
    }
    for (const table of db.tables) await table.bulkAdd(backup.tables[table.name])
  })
}
