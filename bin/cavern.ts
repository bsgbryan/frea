// Frea · keep local file loading independent of access to sibling folders.
export function inline_cavern(page: string, bundle: string) {
  const tag = '<script src="../build/cavern.js"></script>'
  if (page.split(tag).length !== 2 || !bundle.trim() || /<\/script|<!--/i.test(bundle))
    throw new Error('Invalid standalone cavern input')
  return page.replace(tag, () => `<script>\n${bundle}\n</script>`)
}

if (import.meta.main) {
  const result = await Bun.build({ entrypoints: ['scratch/cavern.ts'], minify: true, target: 'browser', format: 'iife', loader: { '.wgsl': 'text' } })
  if (!result.success || result.outputs.length !== 1) throw new Error('Cavern bundle failed')
  const bundle = await result.outputs[0].text()
  const html = inline_cavern(await Bun.file('scratch/cavern.html').text(), bundle)
  await Bun.write('build/cavern.js', bundle)
  await Bun.write('build/cavern.html', html)
  console.log('Open build/cavern.html (standalone)')
}
