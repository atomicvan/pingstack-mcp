// Checks the things the plugin directories don't: that every manifest agrees,
// that claude/skills matches skills, and that the Claude plugin folder holds
// nothing the Claude Code plugin directory refuses.
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, relative } from "node:path";

const root = new URL("..", import.meta.url).pathname;
const errors = [];

const read = (path) => readFileSync(join(root, path));
const json = (path) => {
  try {
    return JSON.parse(read(path).toString());
  } catch (error) {
    errors.push(`${path}: not valid JSON (${error.message})`);
    return null;
  }
};
const walk = (dir) =>
  readdirSync(join(root, dir)).flatMap((name) => {
    const path = join(dir, name);
    return statSync(join(root, path)).isDirectory() ? walk(path) : [path];
  });

// Every JSON file in the repo parses.
const jsonFiles = walk(".").filter((path) => path.endsWith(".json") && !path.includes(".git/"));
const parsed = Object.fromEntries(jsonFiles.map((path) => [relative(".", path), json(path)]));

// Every manifest carries the same version.
const versions = {
  "claude/.claude-plugin/plugin.json": parsed["claude/.claude-plugin/plugin.json"]?.version,
  ".claude-plugin/marketplace.json": parsed[".claude-plugin/marketplace.json"]?.plugins?.[0]?.version,
  ".cursor-plugin/plugin.json": parsed[".cursor-plugin/plugin.json"]?.version,
  "gemini-extension.json": parsed["gemini-extension.json"]?.version,
  "antigravity/plugin.json": parsed["antigravity/plugin.json"]?.version,
  "server.json": parsed["server.json"]?.version,
};
if (new Set(Object.values(versions)).size !== 1) {
  errors.push(
    "Versions don't match:\n" +
      Object.entries(versions)
        .map(([path, version]) => `    ${path}: ${version}`)
        .join("\n"),
  );
}

// Every MCP server address is the production endpoint.
const MCP_URL = "https://app.pingstack.io/mcp";
for (const [path, data] of Object.entries(parsed)) {
  // Any pingstack.io address whose path starts with /mcp, except the docs pages and the icons (/mcp-icon...).
  const urls =
    JSON.stringify(data ?? {}).match(/https?:\/\/(?!docs\.)[\w.-]*pingstack\.io\/mcp(?![\w-])[^"]*/g) ?? [];
  for (const url of urls) {
    if (url !== MCP_URL) errors.push(`${path}: MCP address ${url} should be ${MCP_URL}`);
  }
}

// claude/skills is an exact copy of skills.
const skills = walk("skills").map((path) => relative("skills", path)).sort();
const claudeSkills = walk("claude/skills").map((path) => relative("claude/skills", path)).sort();
for (const path of new Set([...skills, ...claudeSkills])) {
  if (!skills.includes(path)) errors.push(`claude/skills/${path} has no match in skills/`);
  else if (!claudeSkills.includes(path)) errors.push(`skills/${path} is missing from claude/skills/`);
  else if (!read(join("skills", path)).equals(read(join("claude/skills", path)))) {
    errors.push(`claude/skills/${path} differs from skills/${path}`);
  }
}

// The Claude plugin folder holds no image or font except its icon, and no text names one.
const ICON = "claude/.claude-plugin/icon.png";
const BINARY = /\.(png|jpe?g|gif|webp|svg|ico|bmp|avif|woff2?|ttf|otf|eot)$/i;
for (const path of walk("claude")) {
  if (path === ICON) continue;
  if (BINARY.test(path)) {
    errors.push(`${path}: the Claude plugin directory refuses images and fonts other than the icon`);
  } else {
    const named = read(path).toString().match(/[\w./-]+\.(png|jpe?g|gif|webp|svg|ico|woff2?|ttf|otf)\b/gi);
    if (named) errors.push(`${path}: names an image or font file (${named.join(", ")})`);
  }
}

// The Claude plugin's text holds no commands, variables or settings file names.
// The directory's automatic check refuses a version that has them.
const COMMAND_TEXT = [
  [/```|~~~/, "a code block"],
  [/\b(curl|wget|npm|npx|pnpm|yarn|bunx?|pipx?|uvx?|brew|apt(-get)?|sudo|systemctl|crontabs?|chmod|bash|git clone)\b/i, "a command"],
  [/\$[\w{(?]/, "a variable"],
  [/(^|[\s`(])--?[a-z][\w-]*/, "a command option"],
  [/[\w/-]*\.(env|ya?ml|json|toml|ini|sh)\b/i, "a settings or script file"],
  [/\/etc\//, "a system path"],
  [/\b(CLAUDE|AGENTS|GEMINI)\.md\b|\b(SessionStart|PreToolUse|PostToolUse|UserPromptSubmit)\b/, "an agent file or hook"],
  [/&#?\w+;/, "a character code"],
];
for (const path of walk("claude").filter((path) => path !== ICON && !path.endsWith("/.mcp.json"))) {
  read(path)
    .toString()
    .split("\n")
    .forEach((line, index) => {
      for (const [pattern, what] of COMMAND_TEXT) {
        const found = line.match(pattern);
        if (found) errors.push(`${path}:${index + 1}: has ${what} (${found[0].trim()}), which the Claude plugin directory refuses`);
      }
    });
}

// The icon is a square PNG, 512 to 2048 pixels, under 2 MB.
const icon = read(ICON);
const isPng = icon.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
const width = isPng ? icon.readUInt32BE(16) : 0;
const height = isPng ? icon.readUInt32BE(20) : 0;
if (!isPng) errors.push(`${ICON}: not a PNG`);
else if (width !== height || width < 512 || width > 2048) {
  errors.push(`${ICON}: ${width}x${height}, should be square and 512 to 2048 pixels`);
}
if (icon.length >= 2 * 1024 * 1024) errors.push(`${ICON}: ${icon.length} bytes, should be under 2 MB`);

if (errors.length) {
  console.error("Plugin checks failed:\n" + errors.map((error) => `  - ${error}`).join("\n"));
  process.exit(1);
}
console.log(`Plugin checks passed: version ${versions["server.json"]}, ${jsonFiles.length} JSON files, ${skills.length} skill files.`);
