import {
  readdir,
  rm,
  stat,
} from 'node:fs/promises'

import { join } from 'node:path'

import asc from "assemblyscript/asc"

const root = `${process.cwd()}/assembly`

const compile = async (file: string) => {
  const module = file.substring(root.length + 1, file.length - 3)

  const { error, stderr } = await asc.main([
    file,
    "-o", `${process.cwd()}/compiled/${module}.wasm`,
    "-O3",
    "--converge",
    "-b", "esm",
    "--stats",
    "--enable", "simd",
  ])

  if (error) {
    console.error(`Compilation failed: ${module}: ${error.message}`)
    console.error(stderr.toString())
    process.exitCode = 1
  }
  else {
    for (const extension of ['wasm', 'js', 'd.ts']) {
      const output = `compiled/${module}.${extension}`
      if (!(await stat(output)).size) throw new Error(`Empty compiler output: ${output}`)
    }
    console.log(`Compiled ${module.replaceAll('/', '::')}`)
  }
}

const list = async (path: string) => (await readdir(path)).map(n => join(path, n))

const recurse = async (path: string) => {
  for (const e of await list(path)) {
    const s = await stat(e)

    if      (s.isDirectory())   await recurse(e)
    else if (e.endsWith('.ts')) await compile(e)
  }
}

await rm(`${process.cwd()}/compiled`, {
  force:     true,
  recursive: true,
})

await recurse(root)
