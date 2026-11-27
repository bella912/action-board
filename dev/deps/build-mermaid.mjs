import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import * as acorn from "acorn";

const scriptDir = path.dirname(fileURLToPath(import.meta.url));
const projectDir = path.resolve(scriptDir, "../..");
const depsPath = path.join(scriptDir, "deps.json");
const outputPath = path.join(scriptDir, "deps_labeled.mmd");
const depsReport = JSON.parse(fs.readFileSync(depsPath, "utf8").replace(/^\uFEFF/, ""));

const allFiles = new Set();
for (const mod of depsReport.modules || []) {
  if (mod.source) allFiles.add(mod.source);
  for (const dep of mod.dependencies || []) {
    if (dep.resolved) allFiles.add(dep.resolved);
  }
}

const idChars = "0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ";
let idCounter = 0;
const idMap = new Map();

const getId = (key) => {
  if (!idMap.has(key)) {
    const idx = idCounter++;
    const tag =
      idx < idChars.length
        ? idChars[idx]
        : `${idChars[Math.floor(idx / idChars.length) - 1]}${idChars[idx % idChars.length]}`;
    idMap.set(key, tag);
  }
  return idMap.get(key);
};

const rootGroup = { pathKey: "js", name: "js", children: new Map(), files: [] };

for (const filePath of Array.from(allFiles).sort()) {
  const parts = filePath.split("/");
  if (parts[0] !== rootGroup.name) continue;

  let current = rootGroup;
  for (const folder of parts.slice(1, -1)) {
    const nextKey = `${current.pathKey}/${folder}`;
    if (!current.children.has(folder)) {
      current.children.set(folder, {
        pathKey: nextKey,
        name: folder,
        children: new Map(),
        files: [],
      });
    }
    current = current.children.get(folder);
  }
  const fileName = parts[parts.length - 1];
  current.files.push({ filePath, fileName, id: getId(`file:${filePath}`) });
}

const assignGroupIds = (group) => {
  group.subId = getId(`dir:${group.pathKey}`);
  for (const child of group.children.values()) assignGroupIds(child);
};
assignGroupIds(rootGroup);

const formatImportedSpecifiers = (node) => {
  if (!node.specifiers || node.specifiers.length === 0) return [];

  return node.specifiers
    .map((spec) => {
      if (spec.type === "ImportSpecifier") {
        const importedName = spec.imported.name;
        const localName = spec.local.name;
        return importedName === localName ? importedName : `${importedName} as ${localName}`;
      }
      if (spec.type === "ImportDefaultSpecifier") return `default (${spec.local.name})`;
      if (spec.type === "ImportNamespaceSpecifier") return `* as ${spec.local.name}`;
      return "";
    })
    .filter(Boolean);
};

const getImportsByResolvedPath = (sourceFile, depEntries) => {
  const fullSourcePath = path.resolve(projectDir, sourceFile);
  const code = fs.readFileSync(fullSourcePath, "utf8");
  const ast = acorn.parse(code, { ecmaVersion: "latest", sourceType: "module" });

  const rawToResolved = new Map();
  for (const dep of depEntries) {
    if (dep.resolved) rawToResolved.set(dep.module, dep.resolved);
  }

  const edgeSymbols = new Map();
  for (const stmt of ast.body) {
    if (stmt.type !== "ImportDeclaration" || typeof stmt.source?.value !== "string") continue;
    const target = rawToResolved.get(stmt.source.value);
    if (!target) continue;

    if (!edgeSymbols.has(target)) edgeSymbols.set(target, new Set());
    for (const label of formatImportedSpecifiers(stmt)) {
      edgeSymbols.get(target).add(label);
    }
  }
  return edgeSymbols;
};

const lines = [
  "---",
  "config:",
  "  theme: redux-color",
  "  layout: elk",
  "---",
  "flowchart LR",
];

const renderSubgraph = (group, indent = " ") => {
  lines.push(`${indent}subgraph ${group.subId}["${group.name}"]`);
  for (const file of group.files) lines.push(`${indent}  ${file.id}["${file.fileName}"]`);
  for (const child of group.children.values()) renderSubgraph(child, `${indent}  `);
  lines.push(`${indent}end`);
};

renderSubgraph(rootGroup);

for (const mod of depsReport.modules || []) {
  const fromId = getId(`file:${mod.source}`);
  const edgeSymbols = getImportsByResolvedPath(mod.source, mod.dependencies || []);

  for (const dep of mod.dependencies || []) {
    if (!dep.resolved) continue;
    const toId = getId(`file:${dep.resolved}`);
    const symbols = Array.from(edgeSymbols.get(dep.resolved) || []);
    if (symbols.length) {
      const label = symbols.join(", ").replace(/"/g, "'");
      lines.push(`    ${fromId} -->|"${label}"| ${toId}`);
    } else {
      lines.push(`    ${fromId} --> ${toId}`);
    }
  }
}

fs.writeFileSync(outputPath, `${lines.join("\n")}\n`, "utf8");
console.log(`Wrote ${path.relative(projectDir, outputPath)}`);
