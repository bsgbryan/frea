import { existsSync } from 'node:fs'
import { join } from 'node:path'

export const distribution_block = 'Production release blocked: remove AssemblyScript and generated bindings, resolve source rights and review release artifacts and notices (PROVENANCE.md).'

export async function review(root: string, release: boolean) {
  const problems: string[] = []
  const read = (name: string) => Bun.file(join(root, name)).text()
  const parsed = Bun.JSONC.parse(await read('package.json'))
  const manifest = parsed && typeof parsed === 'object' ? parsed : {}
  if (!('name' in manifest) || manifest.name !== 'frea' || !('private' in manifest) ||
      manifest.private !== true || !('license' in manifest) || manifest.license !== 'MIT')
    problems.push('Restore the private frea manifest and historical MIT declaration.')

  const lock = await read('bun.lock')
  const digest = new Bun.CryptoHasher('sha256').update(lock).digest('hex')
  if (digest !== '45c50a7cb50906a2cf9247aa6d25ae3c22cf88804dc8fe1e4e55eb16ebf1aa08')
    problems.push('Review bun.lock changes and update the dependency inventory before repinning.')
  else {
    const pinned = {
      '@webgpu/types': '^0.1.74',
      assemblyscript: '^0.27.37',
      'bun-types': '^1.4.5',
      typescript: '^5.9.3',
    }
    const extra = ['dependencies', 'optionalDependencies', 'peerDependencies', 'overrides', 'resolutions', 'workspaces']
    if (!('devDependencies' in manifest) || !Bun.deepEquals(manifest.devDependencies, pinned) ||
        extra.some(field => field in manifest))
      problems.push('Review manifest dependency changes against bun.lock.')
  }

  const record = await read('PROVENANCE.md')
  for (const [name, credit] of [
    ['src/Legion/index.ts', 'https://maxwellforbes.com/posts/typescript-ecs-implementation/'],
    ['src/Athenaeum/helpers.ts', 'https://www.js-craft.io/blog/clamp-numbers-in-javascript/'],
  ])
    if (!(await read(name)).includes(credit) || !record.includes(credit))
      problems.push(`Restore attribution in ${name} and PROVENANCE.md.`)

  for (const retired of ['src/life', 'scratch/bird.jpg'])
    if (existsSync(join(root, retired))) problems.push(`Review reintroduced material: ${retired}.`)

  if (release) problems.push(distribution_block)
  return problems
}

if (import.meta.main) {
  const args = Bun.argv.slice(2)
  if (args.length && (args.length !== 1 || args[0] !== '--release'))
    throw new Error('Usage: bun bin/review.ts [--release]')
  const problems = await review(process.cwd(), args.length === 1)
  for (const problem of problems) console.error(problem)
  if (problems.length) process.exitCode = 1
  else console.info('Development safeguards passed. Production release remains blocked; see PROVENANCE.md.')
}
