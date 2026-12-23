import { useEffect, useState } from 'react'
import { BookOpen, Check, ChevronDown, Copy, Plug, Wrench } from 'lucide-react'
import { resources, tools } from '../worker/mcpCatalog'
import './mcp.css'

const url = location.origin + '/mcp'

function highlight(text: string) {
  if (text.startsWith('{')) {
    return text.split(/("[^"]+")/g).map((token, i, tokens) =>
      token.startsWith('"') ? (
        <span key={i} className={tokens[i + 1].startsWith(':') ? 'mcp-key' : 'mcp-value'}>
          {token}
        </span>
      ) : (
        token
      ),
    )
  }
  if (!text.endsWith(url)) return text
  return text.split(/(\s+)/).map((token, i) => {
    const kind = token === url ? 'mcp-value' : i === 0 ? 'mcp-key' : token.startsWith('--') ? 'mcp-flag' : ''
    return kind ? (
      <span className={kind} key={i}>
        {token}
      </span>
    ) : (
      token
    )
  })
}

function CopyBlock({ text, label }: { text: string; label: string }) {
  const [state, setState] = useState<'Copy' | 'Copied' | 'Select text to copy'>('Copy')
  useEffect(() => {
    if (state === 'Copy') return
    const timer = setTimeout(() => setState('Copy'), 2500)
    return () => clearTimeout(timer)
  }, [state])
  async function copy() {
    try {
      await navigator.clipboard.writeText(text)
      setState('Copied')
    } catch {
      setState('Select text to copy')
    }
  }
  return (
    <div className="mcp-copy">
      <code>{highlight(text)}</code>
      <button onClick={copy} aria-label={'Copy ' + label}>
        {state === 'Copied' ? <Check size={15} /> : <Copy size={15} />}
        <span aria-live="polite">{state}</span>
      </button>
    </div>
  )
}

function config(vscode: boolean) {
  const server = vscode ? { type: 'http', url } : { url }
  return JSON.stringify({ [vscode ? 'servers' : 'mcpServers']: { feedforthought: server } }, null, 2)
}

const clients = [
  {
    name: 'Claude Code',
    accent: 'claude',
    icon: <img alt="" src="/marks/claudecode.svg" />,
    steps: (
      <>
        <li>
          Run this in your project directory:
          <CopyBlock text={'claude mcp add --transport http feedforthought ' + url} label="command" />
        </li>
        <li>
          Run <code>claude mcp get feedforthought</code> and look for <strong>Connected</strong>.
        </li>
        <li>
          Start a new Claude Code session in the same directory and enter <code>/mcp</code> to see the tools.
        </li>
      </>
    ),
  },
  {
    name: 'Claude Desktop',
    accent: 'claude',
    icon: <img alt="" src="/marks/claude.svg" />,
    steps: (
      <>
        <li>
          Open <strong>Settings → Connectors</strong> and choose <strong>Add custom connector</strong>.
        </li>
        <li>
          Name it <strong>Feedforthought</strong>, paste the server URL above and select <strong>Add</strong>.
        </li>
        <li>
          In a new chat, open the connectors menu and enable Feedforthought. Custom connectors require a
          supported plan and workspace permissions.
        </li>
      </>
    ),
  },
  {
    name: 'ChatGPT',
    accent: 'chatgpt',
    icon: <img alt="" src="/marks/chatgpt.svg" />,
    steps: (
      <>
        <li>
          Open{' '}
          <a href="https://chatgpt.com/plugins" target="_blank" rel="noreferrer">
            ChatGPT Plugins
          </a>{' '}
          and choose <strong>+ → Add custom MCP server</strong>. Availability depends on your account and
          workspace.
        </li>
        <li>
          Name it <strong>Feedforthought</strong>, describe it as “Developer news and releases”, paste the
          server URL above and select <strong>No authentication</strong>.
        </li>
        <li>
          Review the connection, choose <strong>Create as a plugin</strong> and check the tool list. Install
          it, then type <code>@Feedforthought</code> in a new chat.
        </li>
      </>
    ),
  },
  {
    name: 'Codex CLI',
    accent: 'codex',
    icon: <img alt="" src="/marks/codex.svg" />,
    steps: (
      <>
        <li>
          Run this in your terminal:
          <CopyBlock text={'codex mcp add feedforthought --url ' + url} label="command" />
        </li>
        <li>
          Run <code>codex mcp list</code> and check that <strong>feedforthought</strong> is enabled.
        </li>
        <li>
          Start Codex and enter <code>/mcp</code> to check the available tools.
        </li>
      </>
    ),
  },
  {
    name: 'Cursor',
    accent: 'cursor',
    icon: <img alt="" src="/marks/cursor.svg" />,
    steps: (
      <>
        <li>
          Open <code>.cursor/mcp.json</code> in your project or create it.
        </li>
        <li>
          Use this configuration. If the file already lists servers, add only the <code>feedforthought</code>{' '}
          entry under <code>mcpServers</code>.
          <CopyBlock text={config(false)} label="Cursor configuration" />
        </li>
        <li>
          Save and check that Feedforthought is enabled in <strong>Cursor Settings → Tools &amp; MCP</strong>.
          Open Agent chat to try it.
        </li>
      </>
    ),
  },
  {
    name: 'VS Code',
    accent: 'vscode',
    icon: <img alt="" src="/marks/githubcopilot.svg" />,
    steps: (
      <>
        <li>
          Open or create <code>.vscode/mcp.json</code> in your workspace.
        </li>
        <li>
          Use this configuration. If you have other servers, add only the <code>feedforthought</code> entry
          under <code>servers</code>.
          <CopyBlock text={config(true)} label="VS Code configuration" />
        </li>
        <li>
          Run <strong>MCP: List Servers</strong> in the Command Palette, select{' '}
          <strong>feedforthought → Start</strong> and check the tools in Copilot Chat.
        </li>
      </>
    ),
  },
  {
    name: 'Antigravity CLI',
    accent: 'antigravity',
    icon: <img alt="" src="/marks/antigravity.svg" />,
    steps: (
      <>
        <li>
          Run this in your terminal to add Feedforthought to your global Antigravity configuration:
          <CopyBlock text={'agy mcp add --type http feedforthought ' + url} label="command" />
        </li>
        <li>
          Run <code>agy mcp list</code> and check that <strong>feedforthought</strong> is listed with the
          server URL above.
        </li>
        <li>
          Start Antigravity with <code>agy</code>, then enter <code>/mcp</code> to check the connection and
          view the available tools.{' '}
          <a href="https://antigravity.google/docs/mcp/" target="_blank" rel="noreferrer">
            Google’s MCP guide
          </a>
        </li>
      </>
    ),
  },
  {
    name: 'Other clients',
    accent: 'other',
    icon: <Plug />,
    steps: (
      <>
        <li>
          Open your client’s MCP settings and add a remote server named <strong>feedforthought</strong>.
        </li>
        <li>
          Choose <strong>Streamable HTTP</strong>, paste the full server URL above and leave authentication
          off.
        </li>
        <li>
          Save and refresh the tool list. Look for <code>get_latest_news</code> before trying the prompt
          below.
        </li>
      </>
    ),
  },
]

export function McpGuide() {
  const [client, select] = useState(clients[0])
  return (
    <div className="layout mcp">
      <main>
        <h1>
          <img src="/marks/modelcontextprotocol.svg" alt="" />
          MCP server
        </h1>
        <p>
          Connect your assistant to Feedforthought with the Model Context Protocol. Search developer news,
          track releases and check security advisories from your chat.
        </p>
        <section className="mcp-endpoint">
          <div className="eyebrow">Server URL</div>
          <CopyBlock text={url} label="server URL" />
          <small>Streamable HTTP · Read-only · No API key required</small>
          {location.protocol !== 'https:' && (
            <p>For cloud clients, open this guide on your public HTTPS site to copy its URL.</p>
          )}
        </section>
        <h2>Choose your client</h2>
        <div className="mcp-clients" role="group" aria-label="Choose your client">
          {clients.map((c) => (
            <button key={c.name} data-client={c.accent} aria-pressed={client === c} onClick={() => select(c)}>
              {c.icon}
              {c.name}
            </button>
          ))}
        </div>
        <section
          key={client.name}
          data-client={client.accent}
          className="mcp-steps"
          aria-label={client.name + ' setup'}
        >
          <ol>{client.steps}</ol>
        </section>
        <div className="eyebrow">Try this prompt</div>
        <CopyBlock
          text="Use Feedforthought to find the latest PostgreSQL releases and link to the original announcements."
          label="example prompt"
        />
        <details>
          <summary>
            Having trouble connecting? <ChevronDown size={16} />
          </summary>
          <p>
            If you see <code>ENOTFOUND https</code>, replace the entire URL field. Make sure it starts with
            just one <code>https://</code> and ends in <code>/mcp</code>. Restart the client after saving.
          </p>
          <p>
            A browser may show <code>405</code> at this URL. The server accepts MCP requests by HTTP POST.
            Check the connection from your client instead.
          </p>
        </details>
      </main>
      <aside>
        <section>
          <h2>
            <Wrench />
            Available tools
          </h2>
          {Object.entries(tools).map(([name, description]) => (
            <div className="mcp-entry" key={name}>
              <code className="mcp-key">{name}</code>
              <p>{description}</p>
            </div>
          ))}
        </section>
        <section>
          <h2>
            <BookOpen />
            Resources
          </h2>
          {Object.entries(resources).map(([uri, { name }]) => (
            <div className="mcp-entry" key={uri}>
              <code className="mcp-value">{uri}</code>
              <p>{name}</p>
            </div>
          ))}
        </section>
      </aside>
    </div>
  )
}
