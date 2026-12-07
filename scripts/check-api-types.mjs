#!/usr/bin/env node
/**
 * 校验 `lib/api-schema.d.ts` 与契约快照 `docs/api/openapi.json` 保持一致。
 *
 * 生成到临时目录后与提交的文件逐字节比较，因此不会在失败时改写工作区。
 * 用法（门禁调用）：node frontend/scripts/check-api-types.mjs
 */
import { spawnSync } from 'node:child_process'
import { existsSync, mkdtempSync, readFileSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { dirname, join, relative, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

const here = dirname(fileURLToPath(import.meta.url))
const frontend = resolve(here, '..')
const repoRoot = resolve(frontend, '..')
const schema = join(repoRoot, 'docs', 'api', 'openapi.json')
const committed = join(frontend, 'lib', 'api-schema.d.ts')
const cli = join(frontend, 'node_modules', 'openapi-typescript', 'bin', 'cli.js')

const fail = (message) => {
  console.error(`[api-types] ${message}`)
  process.exit(1)
}

if (!existsSync(schema)) {
  fail(
    `找不到契约快照：${schema}\n` +
      '该命令要求仓库按 AIWorkSpace 结构存放（frontend/ 与 docs/api/ 同级）。',
  )
}

if (!existsSync(cli)) {
  fail(`找不到 openapi-typescript，先执行：npm --prefix frontend install`)
}

const scratch = mkdtempSync(join(tmpdir(), 'api-types-'))

try {
  const generated = join(scratch, 'api-schema.d.ts')
  const result = spawnSync(process.execPath, [cli, schema, '-o', generated], {
    cwd: frontend,
    stdio: ['ignore', 'ignore', 'inherit'],
  })

  if (result.status !== 0) {
    fail(`生成派生类型失败（退出码 ${result.status ?? 1}），先修契约快照。`)
  }

  if (!existsSync(committed)) {
    fail(`缺少 ${relative(repoRoot, committed)}，执行：npm --prefix frontend run api:types`)
  }

  if (!readFileSync(generated).equals(readFileSync(committed))) {
    fail(
      `派生类型已过期，执行：npm --prefix frontend run api:types\n` +
        `  契约快照：${relative(repoRoot, schema)}\n` +
        `  派生物：${relative(repoRoot, committed)}`,
    )
  }

  console.log('[api-types] 派生类型与契约快照一致。')
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
