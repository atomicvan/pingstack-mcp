# Publishing a new version

These steps are for Pingstack maintainers.

## Keep the versions in step

`server.json`, `gemini-extension.json`, `claude/.claude-plugin/plugin.json`,
`.claude-plugin/marketplace.json`, `.cursor-plugin/plugin.json` and
`antigravity/plugin.json` carry the same version as the `version` the server
reports in the app (`Automation::Tools::VERSION` in
`app/services/automation/tools.rb`). Bump all seven together when the tools, the description or the setup changes.
Registry versions can't be changed or reused once published.

## Official MCP Registry

The registry name `io.pingstack/pingstack` belongs to the `pingstack.io`
domain, so publishing needs proof that we control it. Install the publisher
with `brew install mcp-publisher`, then pick one of these.

**HTTP (no DNS access needed).** Generate a key once, with OpenSSL 3
(`brew install openssl@3`; macOS's built-in LibreSSL can't make Ed25519 keys):

```sh
OPENSSL=/opt/homebrew/opt/openssl@3/bin/openssl
$OPENSSL genpkey -algorithm Ed25519 -out key.pem
echo "v=MCPv1; k=ed25519; p=$($OPENSSL pkey -in key.pem -pubout -outform DER | tail -c 32 | base64)"
```

Serve that line as plain text at `https://pingstack.io/.well-known/mcp-registry-auth`
(in the sales site, `public/.well-known/mcp-registry-auth`). The registry
doesn't follow redirects, so it has to load directly on the apex domain. Then:

```sh
mcp-publisher login http --domain pingstack.io \
  --private-key "$($OPENSSL pkey -in key.pem -noout -text | grep -A3 'priv:' | tail -n +2 | tr -d ' :\n')"
mcp-publisher validate
mcp-publisher publish
```

**DNS.** Add the same `v=MCPv1; k=ed25519; p=...` line as a TXT record on
`pingstack.io`, wait until `dig TXT pingstack.io +short` shows it, and use
`mcp-publisher login dns --domain pingstack.io --private-key ...` instead.

Keep `key.pem` in the password manager, never in a repository, and leave the
file or TXT record in place for the next version.

Check the listing:

```sh
curl "https://registry.modelcontextprotocol.io/v0.1/servers?search=io.pingstack/pingstack"
```

## Claude Code plugin

`.claude-plugin/marketplace.json` makes this repository a plugin marketplace.
The plugin itself lives in `claude/`: its `.claude-plugin/plugin.json`, its
`.mcp.json` server, its own copy of the skills and `.claude-plugin/icon.png`.
It's kept apart from the rest of the repository because the Claude plugin
directory refuses a new plugin that contains any image besides its icon, and
the Cursor and Antigravity logos live here too. Keep `claude/` free of other
images and fonts, and don't name the icon file anywhere in it. Check the
marketplace and the plugin with `claude plugin validate .` and
`claude plugin validate claude` before tagging.

## Skills

The `skills` folder holds one folder per skill, each with a `SKILL.md`, and
Cursor finds them there without a manifest entry. `claude/skills` is a copy for
the Claude Code plugin: change both together, and check they match with
`diff -r skills claude/skills`. Keep each
skill's `name` equal to its folder name, in lowercase with hyphens, and keep
the frontmatter to `name` and `description` so both clients accept it. Skills
name the server's tools, so update them when a tool is renamed or removed.
`claude plugin validate claude` checks the Claude copy along with the plugin.

Skills may edit files in the user's project, but must never edit crontabs,
`/etc/cron.d`, systemd units or anything else that changes what runs on the
user's machine. They show the lines for the user to add. The Claude plugin
directory refuses those edits from organizations that aren't Verified, even
when the user asks for them (decided on appeal, December 31, 2026).

Skills and `claude/README.md` also can't contain commands, code blocks,
variables such as an environment variable with a dollar sign, or names of
settings files. The directory refuses those automatically. Describe the step
in plain words, and Claude writes the command when it runs the skill. The
plugin has its own README because `claude plugin validate` falls back to the
one at the root, which has setup commands. Ignore its advice to add an install
line.

## Checks

The Plugin checks workflow runs on every pull request and every push to `main`.
The Claude Code plugin directory publishes passing versions from `main` on its
own, so merge only when it's green. Run the same checks locally with
`node scripts/check-plugin.mjs`, `claude plugin validate .` and
`claude plugin validate claude`. The script fails when:

- the version differs across the Claude, marketplace, Cursor, Gemini,
  Antigravity and registry manifests
- any Pingstack MCP address isn't `https://app.pingstack.io/mcp`
- `claude/skills` doesn't match `skills`
- `claude/` holds an image or font other than its icon, or names one
- text in `claude/` has a code block, command, variable, command option, system
  path, or the name of a settings or agent file
- the icon isn't a square PNG from 512 to 2048 pixels and under 2 MB

## Gemini CLI

Gemini CLI installs the extension straight from the default branch. The repository needs the
`gemini-cli-extension` GitHub topic to appear in the extension gallery.

## Cursor plugin

`.cursor-plugin/plugin.json` makes this repository a Cursor plugin, and
`mcp.json` (not Claude's `.mcp.json`) is its server. Its logo is the 512px
icon in the assets folder. Cursor Marketplace submissions go through
https://cursor.com/marketplace/publish; the checklist is in
https://cursor.com/docs/reference/plugins.

## Antigravity plugin

The plugin lives in `antigravity/` (`plugin.json`, `mcp_config.json`, its own
`README.md` and a logo in its assets folder), apart from the repository root, because
Antigravity's strict check warns about the Claude and Gemini files there. The
logo is the color mark with transparent padding, so it works on light and dark
themes. Before tagging, check it with
`agy plugin validate --strict antigravity` (no errors and no warnings) and
`agy plugin install ./antigravity`. Marketplace listings go through the
partner intake form linked from https://antigravity.google/docs/build-plugins.
