import { randomUUID } from 'node:crypto'
import { writeFile } from 'node:fs/promises'
import { join } from 'node:path'
import { BACKUP_FORMAT } from '../shared/backup'

export async function writeBackup(directory: string, text: string): Promise<string> {
  if (JSON.parse(text)?.format !== BACKUP_FORMAT) throw new Error('Unsupported backup')
  const date = new Date().toISOString().slice(0, 10)
  const name = 'Scholar-Board-' + date + '-' + randomUUID().slice(0, 8) + '.json'
  await writeFile(join(directory, name), text, { flag: 'wx', mode: 0o600 })
  return name
}
