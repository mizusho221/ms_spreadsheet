import fs from "node:fs";
import path from "node:path";
import ts from "typescript";

const rootDir = process.cwd();
const srcDir = path.join(rootDir, "src");
const distDir = path.join(rootDir, "dist");

function toVendorImport(fromFilePath, vendorFile) {
  const rel = path
    .relative(
      path.dirname(fromFilePath),
      path.join(srcDir, "__vendor", vendorFile),
    )
    .replace(/\\/g, "/");
  return rel.startsWith(".") ? rel : `./${rel}`;
}

function resolveRelativeImport(fromFilePath, specifier) {
  if (specifier === "react")
    return toVendorImport(fromFilePath, "react.esm.js");
  if (specifier === "react-dom")
    return toVendorImport(fromFilePath, "react-dom.esm.js");
  if (specifier === "react-dom/client")
    return toVendorImport(fromFilePath, "react-dom-client.esm.js");

  if (specifier.startsWith(".")) {
    const dir = path.dirname(fromFilePath);
    const base = path.resolve(dir, specifier);
    const candidates = [
      base,
      `${base}.ts`,
      `${base}.tsx`,
      `${base}.js`,
      `${base}.jsx`,
      path.join(base, "index.ts"),
      path.join(base, "index.tsx"),
    ];
    for (const candidate of candidates) {
      if (fs.existsSync(candidate) && fs.statSync(candidate).isFile()) {
        if (candidate.endsWith(".css")) {
          return toVendorImport(fromFilePath, "noop.js");
        }
        const outJs = candidate.replace(/\.(tsx?|jsx?)$/, ".js");
        const rel = path.relative(dir, outJs).replace(/\\/g, "/");
        return rel.startsWith(".") ? rel : `./${rel}`;
      }
    }
  }
  return specifier;
}

function collectFiles(dir) {
  const results = [];
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const full = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      results.push(...collectFiles(full));
    } else {
      results.push(full);
    }
  }
  return results;
}

function transpileFile(filePath) {
  const source = fs.readFileSync(filePath, "utf8");
  const result = ts.transpileModule(source, {
    fileName: filePath,
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.React,
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
    },
    transformers: {
      after: [
        (context) => (sourceFile) => {
          const visitor = (node) => {
            if (
              ts.isImportDeclaration(node) &&
              ts.isStringLiteral(node.moduleSpecifier)
            ) {
              const resolved = resolveRelativeImport(
                filePath,
                node.moduleSpecifier.text,
              );
              if (resolved !== node.moduleSpecifier.text) {
                return context.factory.updateImportDeclaration(
                  node,
                  node.modifiers,
                  node.importClause,
                  context.factory.createStringLiteral(resolved),
                  node.attributes,
                );
              }
            }
            if (
              ts.isExportDeclaration(node) &&
              node.moduleSpecifier &&
              ts.isStringLiteral(node.moduleSpecifier)
            ) {
              const resolved = resolveRelativeImport(
                filePath,
                node.moduleSpecifier.text,
              );
              if (resolved !== node.moduleSpecifier.text) {
                return context.factory.updateExportDeclaration(
                  node,
                  node.modifiers,
                  node.isTypeOnly,
                  node.exportClause,
                  context.factory.createStringLiteral(resolved),
                  node.attributes,
                );
              }
            }
            return ts.visitEachChild(node, visitor, context);
          };
          return ts.visitNode(sourceFile, visitor);
        },
      ],
    },
  });

  // Never embed local API keys into public production builds
  return result.outputText.replace(
    /\bimport\.meta\.env\b/g,
    JSON.stringify({ VITE_GEMINI_API_KEY: "" }),
  );
}

function build() {
  fs.rmSync(distDir, { recursive: true, force: true });
  fs.mkdirSync(distDir, { recursive: true });

  const vendorOutDir = path.join(distDir, "vendor");
  const esmVendorOutDir = path.join(distDir, "src", "__vendor");
  fs.mkdirSync(vendorOutDir, { recursive: true });
  fs.mkdirSync(esmVendorOutDir, { recursive: true });

  fs.copyFileSync(
    path.join(rootDir, "node_modules/react/umd/react.production.min.js"),
    path.join(vendorOutDir, "react.js"),
  );
  fs.copyFileSync(
    path.join(
      rootDir,
      "node_modules/react-dom/umd/react-dom.production.min.js",
    ),
    path.join(vendorOutDir, "react-dom.js"),
  );

  fs.writeFileSync(
    path.join(esmVendorOutDir, "react.esm.js"),
    `const R = window.React;\nexport default R;\nexport const { Children, Component, Fragment, Profiler, PureComponent, StrictMode, Suspense, cloneElement, createContext, createElement, createFactory, createRef, forwardRef, isValidElement, lazy, memo, startTransition, useCallback, useContext, useDebugValue, useDeferredValue, useEffect, useId, useImperativeHandle, useInsertionEffect, useLayoutEffect, useMemo, useReducer, useRef, useState, useSyncExternalStore, useTransition, version } = R;\n`,
  );
  fs.writeFileSync(
    path.join(esmVendorOutDir, "react-dom.esm.js"),
    `const RD = window.ReactDOM;\nexport default RD;\nexport const { createPortal, flushSync } = RD;\n`,
  );
  fs.writeFileSync(
    path.join(esmVendorOutDir, "react-dom-client.esm.js"),
    `const RD = window.ReactDOM;\nexport default RD;\nexport const createRoot = RD.createRoot;\nexport const hydrateRoot = RD.hydrateRoot;\n`,
  );
  fs.writeFileSync(path.join(esmVendorOutDir, "noop.js"), "export {};\n");

  for (const filePath of collectFiles(srcDir)) {
    const rel = path.relative(rootDir, filePath);
    if (filePath.endsWith(".d.ts")) continue;
    if (filePath.endsWith(".css")) {
      const dest = path.join(distDir, rel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.copyFileSync(filePath, dest);
      continue;
    }
    if (filePath.endsWith(".ts") || filePath.endsWith(".tsx")) {
      const outRel = rel.replace(/\.tsx?$/, ".js");
      const dest = path.join(distDir, outRel);
      fs.mkdirSync(path.dirname(dest), { recursive: true });
      fs.writeFileSync(dest, transpileFile(filePath), "utf8");
    }
  }

  const distHtml = `<!doctype html>
<html lang="ja">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>MS Spreadsheet — AI搭載表計算ソフト</title>
    <link rel="stylesheet" href="./src/styles/spreadsheet.css" />
  </head>
  <body>
    <div id="root"></div>
    <script src="./vendor/react.js"></script>
    <script src="./vendor/react-dom.js"></script>
    <script type="module" src="./src/main.js"></script>
  </body>
</html>
`;
  fs.writeFileSync(path.join(distDir, "index.html"), distHtml, "utf8");
  console.log("本番ビルド完了: dist/");
}

build();
