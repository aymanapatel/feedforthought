// Offline asset preparation: keep the full Simple Icons catalogue out of the client bundle.
import * as icons from 'simple-icons'
import { existsSync, writeFileSync } from 'node:fs'
import { catalogue } from './catalog.mjs'
const keep =
  'angular ansible apache apachekafka apachepulsar bun cloudflare containerd cypress dart deno devdotto django docker elixir expo fastapi git github go gradle grafana helm javascript jetbrains keycloak kotlin kubernetes laravel linux mysql neovim nextdotjs nginx nodedotjs openjdk opentofu postgresql prisma pulumi python quarkus react redis rollupdotjs ruby rust spring springboot sqlite typescript v8 vite ycombinator cplusplus c dotnet php modelcontextprotocol webassembly vuedotjs intellijidea apachemaven debian apachetomcat apacheflink apachegroovy springsecurity nvidia googlecloud netflix apacheparquet apachespark solidity android apple firefox caddy webkit openssl nginx mongoDB apachehbase swift compilerexplorer npm redis webassembly'
    .toLowerCase()
    .split(' ')
const names = new Set(keep)
for (const client of ['claude', 'claudecode', 'cursor', 'githubcopilot']) names.add(client)
for (const { slug } of catalogue()) {
  const base = slug.replace(/-(blog|news|insider)$/, '')
  const compact = base.replaceAll('-', '')
  for (const name of [compact, base.replaceAll('-', 'dot'), 'apache' + compact]) names.add(name)
}
const colors = {}
for (const { slug, svg, hex } of Object.values(icons)) {
  if (!names.has(slug)) continue
  const file = 'public/marks/' + slug + '.svg'
  colors[slug] = '#' + hex
  if (!existsSync(file)) writeFileSync(file, svg.replace('<svg ', '<svg fill="#' + hex + '" '))
}
writeFileSync('src/marks.json', JSON.stringify(colors, null, 2) + '\n')
console.log('Bundled', Object.keys(colors).length, 'technology logos')
