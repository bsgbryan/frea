// Frea · keep local file loading independent of access to sibling folders.
export function inline_cavern(page: string, bundle: string, name: 'cavern' | 'crossing' | 'rhythm' | 'turns' | 'foot' | 'somewhere' | 'evening' | 'harbor' = 'cavern') {
  const tag = `<script src="../build/${name}.js"></script>`
  if (page.split(tag).length !== 2 || !bundle.trim() || /<\/script|<!--/i.test(bundle))
    throw new Error('Invalid standalone cavern input')
  return page.replace(tag, () => `<script>\n${bundle}\n</script>`)
}

if (import.meta.main && ['--foot','--somewhere'].includes(Bun.argv[2])) {
  const name = Bun.argv[2] === '--foot' ? 'foot' : 'somewhere'
  const build = await Bun.build({entrypoints:[`scratch/${name}.ts`],minify:true,target:'browser',format:'iife'})
  if (!build.success || build.outputs.length !== 1) throw new Error(`${name} study bundle failed`)
  const page = inline_cavern(await Bun.file(`scratch/${name}.html`).text(),await build.outputs[0].text(),name)
  await Bun.write(`build/${name}.html`,page)
  console.log(`Standalone study: build/${name}.html`)
} else if (import.meta.main) {
  const result = await Bun.build({ entrypoints: ['scratch/cavern.ts'], minify: true, target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
  if (!result.success || result.outputs.length !== 1) throw new Error('Cavern bundle failed')
  const bundle = await result.outputs[0].text()
  const html = inline_cavern(await Bun.file('scratch/cavern.html').text(), bundle)
  await Bun.write('build/cavern.js', bundle)
  await Bun.write('build/cavern.html', html)
  for (const [name,extension] of [['crossing','js'],['rhythm','ts'],['turns','js']] as const) {
    const study = await Bun.build({ entrypoints: [`scratch/${name}.${extension}`], minify: true, target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
    if (!study.success || study.outputs.length !== 1) throw new Error(`Failed to build ${name}`)
    const page = inline_cavern(await Bun.file(`scratch/${name}.html`).text(), await study.outputs[0].text(), name)
    await Bun.write(`build/${name}.html`,page)
  }
  console.log('Standalone pages: build/cavern.html, build/crossing.html, build/rhythm.html and build/turns.html')
}
