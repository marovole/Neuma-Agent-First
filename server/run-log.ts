import { appendFile, mkdir } from 'node:fs/promises'
import path from 'node:path'

export async function appendRunLog(record: object): Promise<void> {
  if (process.env.SAVE_RUNS !== 'true') return

  const dataDirectory = path.join(process.cwd(), 'data')
  await mkdir(dataDirectory, { recursive: true })
  await appendFile(
    path.join(dataDirectory, 'runs.jsonl'),
    `${JSON.stringify(record)}\n`,
    'utf8',
  )
}
