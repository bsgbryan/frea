import { networkInterfaces } from "node:os"

const transpile = async (path: string) => {
	const trans   = new Bun.Transpiler(),
      	content = Bun.file(path)

	if (await content.exists()) {
		const text 		= await content.text(),
		      shaders = {}

  	let processed = ''
  
  	for (const t of text.split('\n')) {
  	  if (t.includes('import') && t.includes('.wgsl')) {
  	    const tokens = t.split('@/').map(t => t.replaceAll("'", '').replaceAll("\"", ''))
  	    const name   = t.split(/\s+/)[1]
  	    const shader = await Bun.file(`${process.cwd()}/src/${tokens[1]}`).text()
  
  	    shaders[name] = `\`${shader}\``
  	  }
  	  else if (t.startsWith('export')) {
  	    for (const [name, contents] of Object.entries(shaders))
  	      processed += `const ${name} = ${contents}\n\n`
  
  	    processed += `${t}\n`
  	  }
  	  else processed += `${t}\n`
  	}

  	const stripped = processed.replaceAll('@/', '/').replaceAll('#/', '/compiled/'),
  	      output 	 = await trans.transform(stripped, 'ts'),
  	      res    	 = new Response(output)
  
  	res.headers.set('Content-Type', 'text/javascript')
    res.headers.set('Expires', new Date(Date.now() + (60 * 60 * 24 * 31 * 1000)).toUTCString())
  
    return res
  }
  else return new Response(`Couldn't find ${path}`, { status: 404 })
}

const local_ip = () => {
  const nets = networkInterfaces();
  for (const name of Object.keys(nets)) {
    for (const net of nets[name] ?? [])
      if (net.family === "IPv4" && !net.internal) return net.address
  }
  return "localhost"
}

Bun.serve({
  development: true,

  tls: {
    key: Bun.file("./key.pem"),
    cert: Bun.file("./cert.pem"),
  },

  async fetch(req) {
    if (req.url.endsWith(`${local_ip()}:1138/`) || req.url.endsWith('localhost:1138/'))
      return new Response(Bun.file(`${process.cwd()}/scratch/index.html`))

    if (req.url.endsWith('.ts')) {
      return await transpile(`${process.cwd()}${new URL(req.url).pathname}`)
    }
    else if (req.url.endsWith('favicon.ico'))
      return new Response('OHAI')
    else if (req.url.includes('/build/')) {
      return new Response(Bun.file(`${process.cwd()}${new URL(req.url).pathname}`))
    }
    else if (req.url.includes('/compiled/')) {
      const path = new URL(req.url).pathname,
            ext  = path.endsWith('.wasm') ? '' : '.js'

      return new Response(Bun.file(`${process.cwd()}${path}${ext}`))
    }
    else {
      const path   	 = new URL(req.url).pathname,
			      middle 	 = '/src',
			      p      	 = `${process.cwd()}${middle}${path}.ts`,
			      file   	 = Bun.file(p),
						exists   = await file.exists(),
            location = `${process.cwd()}${middle}${exists ? `${path}.ts` : `${path}/index.ts`}`

      return await transpile(location)
    }
  },
  port: 1138,
})

console.info(`Frea is listening on http://localhost:1138`)
