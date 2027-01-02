/** @jest-environment node */
import { spawnSync } from 'node:child_process'
import { chmodSync, mkdtempSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { delimiter, join } from 'node:path'

function backupWith(dumped: string) {
  const dir = mkdtempSync(join(tmpdir(), 'backup-'))
  const cli = join(dir, 'supabase')
  writeFileSync(cli, `#!/bin/sh\nwhile [ "$1" != "-f" ]; do shift; done\nprintf '${dumped}' > "$2"\n`)
  chmodSync(cli, 0o755)
  return spawnSync('node', ['scripts/db-backup.mjs', 'test'], {
    env: { ...process.env, PATH: `${dir}${delimiter}${process.env.PATH}`, FOODLISTER_BACKUP_DIR: join(dir, 'out') },
    encoding: 'utf8',
  }).status
}

describe('db-backup', () => {
  it('succeeds when the dump has content', () => {
    expect(backupWith('select 1;')).toBe(0)
  })
  it('fails when the dump is empty, so promotion stops before the push', () => {
    expect(backupWith('')).toBe(1)
  })
})
