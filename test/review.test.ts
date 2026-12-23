import { expect, test } from 'bun:test'
import { mkdtemp, rm } from 'node:fs/promises'
import { tmpdir } from 'node:os'
import { join } from 'node:path'
import { review } from '../bin/review'

test('development source review passes independently of the production release block', async () => {
  expect(await review(process.cwd(), false)).toEqual([])
  expect(await review(process.cwd(), true)).toEqual([
    'Production release blocked: remove AssemblyScript and generated bindings, resolve source rights and review release artifacts and notices (PROVENANCE.md).',
  ])
})

test('report independent changes and recover after restoring the reviewed files', async () => {
  const root = await mkdtemp(join(tmpdir(), 'frea-review-'))
  try {
    const write = (name: string, value: string) => Bun.write(join(root, name), value)
    const restore = async (name: string) => write(name, await Bun.file(name).text())
    const files = ['bun.lock', 'package.json', 'PROVENANCE.md', 'src/Legion/index.ts', 'src/Athenaeum/helpers.ts']
    for (const name of files) await restore(name)
    await write('package.json', '{"name":"frea","license":"MIT","private":false}')
    await write('src/Legion/index.ts', '')
    await write('src/Athenaeum/helpers.ts', '')
    await write('bun.lock', 'changed')
    await write('src/life/index.tsx', '')
    await write('scratch/bird.jpg', '')
    expect(await review(root, false)).toEqual([
      'Restore the private frea manifest and historical MIT declaration.',
      'Review bun.lock changes and update the dependency inventory before repinning.',
      'Restore attribution in src/Legion/index.ts and PROVENANCE.md.',
      'Restore attribution in src/Athenaeum/helpers.ts and PROVENANCE.md.',
      'Review reintroduced material: src/life.',
      'Review reintroduced material: scratch/bird.jpg.',
    ])
    for (const name of files) await restore(name)
    await rm(join(root, 'src/life'), { recursive: true })
    await rm(join(root, 'scratch/bird.jpg'))
    expect(await review(root, false)).toEqual([])
    const manifest = await Bun.file('package.json').text()
    await write('package.json', manifest.replace('^0.1.74', '*'))
    expect(await review(root, false)).toEqual(['Review manifest dependency changes against bun.lock.'])
  } finally {
    await rm(root, { recursive: true, force: true })
  }
})
