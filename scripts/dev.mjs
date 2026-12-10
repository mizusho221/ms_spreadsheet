import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import ts from "typescript";

const rootDir = process.cwd();
const port = Number(process.env.PORT || 5173);

function loadEnvGeminiKey() {
  for (const filename of [".env.local", ".env"]) {
    const filePath = path.join(rootDir, filename);
    if (!fs.existsSync(filePath)) continue;
    const content = fs.readFileSync(filePath, "utf8");
    for (const line of content.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith("#")) continue;
      const eqIdx = trimmed.indexOf("=");
      if (eqIdx === -1) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      let val = trimmed.slice(eqIdx + 1).trim();
      if (
        (val.startsWith('"') && val.endsWith('"')) ||
        (val.startsWith("'") && val.endsWith("'"))
      ) {
        val = val.slice(1, -1);
      }
      if (key === "VITE_GEMINI_API_KEY" && val) {
        return val;
      }
    }
  }
  return process.env.VITE_GEMINI_API_KEY || "";
}

function resolveImportPath(fromFilePath, specifier) {
  if (specifier === "react") return "/vendor/react.esm.js";
  if (specifier === "react-dom") return "/vendor/react-dom.esm.js";
  if (specifier === "react-dom/client")
    return "/vendor/react-dom-client.esm.js";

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
        const rel = "/" + path.relative(rootDir, candidate).replace(/\\/g, "/");
        if (rel.endsWith(".css")) {
          return `${rel}?esm`;
        }
        return rel;
      }
    }
  }
  return specifier;
}

function transpileTsModule(filePath, geminiKey) {
  const source = fs.readFileSync(filePath, "utf8");

  const result = ts.transpileModule(source, {
    fileName: filePath,
    compilerOptions: {
      target: ts.ScriptTarget.ES2020,
      module: ts.ModuleKind.ESNext,
      jsx: ts.JsxEmit.React,
      esModuleInterop: true,
      allowSyntheticDefaultImports: true,
      sourceMap: false,
      inlineSourceMap: true,
    },
    transformers: {
      after: [
        (context) => (sourceFile) => {
          const visitor = (node) => {
            if (
              ts.isImportDeclaration(node) &&
              ts.isStringLiteral(node.moduleSpecifier)
            ) {
              const resolved = resolveImportPath(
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
              const resolved = resolveImportPath(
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

  const envExpr = JSON.stringify({ VITE_GEMINI_API_KEY: geminiKey });
  return result.outputText.replace(/\bimport\.meta\.env\b/g, envExpr);
}

const REACT_ESM_SHIM = `
const R = window.React;
export default R;
export const {
  Children, Component, Fragment, Profiler, PureComponent, StrictMode,
  Suspense, cloneElement, createContext, createElement, createFactory,
  createRef, forwardRef, isValidElement, lazy, memo, startTransition,
  useCallback, useContext, useDebugValue, useDeferredValue, useEffect,
  useId, useImperativeHandle, useInsertionEffect, useLayoutEffect,
  useMemo, useReducer, useRef, useState, useSyncExternalStore,
  useTransition, version
} = R;
`;

const REACT_DOM_ESM_SHIM = `
const RD = window.ReactDOM;
export default RD;
export const { createPortal, flushSync } = RD;
`;

const REACT_DOM_CLIENT_ESM_SHIM = `
const RD = window.ReactDOM;
export default RD;
export const createRoot = RD.createRoot;
export const hydrateRoot = RD.hydrateRoot;
`;

const server = http.createServer((req, res) => {
  const [reqPath, query] = (req.url || "/").split("?");

  try {
    if (reqPath === "/" || reqPath === "/index.html") {
      const html = fs.readFileSync(path.join(rootDir, "index.html"), "utf8");
      res.writeHead(200, {
        "Content-Type": "text/html; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(html);
      return;
    }

    if (reqPath === "/vendor/react.js") {
      const file = fs.readFileSync(
        path.join(rootDir, "node_modules/react/umd/react.development.js"),
        "utf8",
      );
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
      });
      res.end(file);
      return;
    }

    if (reqPath === "/vendor/react-dom.js") {
      const file = fs.readFileSync(
        path.join(
          rootDir,
          "node_modules/react-dom/umd/react-dom.development.js",
        ),
        "utf8",
      );
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
      });
      res.end(file);
      return;
    }

    if (reqPath === "/vendor/react.esm.js") {
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
      });
      res.end(REACT_ESM_SHIM);
      return;
    }

    if (reqPath === "/vendor/react-dom.esm.js") {
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
      });
      res.end(REACT_DOM_ESM_SHIM);
      return;
    }

    if (reqPath === "/vendor/react-dom-client.esm.js") {
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
      });
      res.end(REACT_DOM_CLIENT_ESM_SHIM);
      return;
    }

    const safeRel = reqPath.replace(/^\/+/, "");
    const targetPath = path.resolve(rootDir, safeRel);
    if (!targetPath.startsWith(rootDir) || !fs.existsSync(targetPath)) {
      res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Not Found");
      return;
    }

    if (targetPath.endsWith(".css")) {
      if (query === "esm") {
        res.writeHead(200, {
          "Content-Type": "application/javascript; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end("export {};");
      } else {
        const css = fs.readFileSync(targetPath, "utf8");
        res.writeHead(200, {
          "Content-Type": "text/css; charset=utf-8",
          "Cache-Control": "no-store",
        });
        res.end(css);
      }
      return;
    }

    if (
      targetPath.endsWith(".ts") ||
      targetPath.endsWith(".tsx") ||
      targetPath.endsWith(".js") ||
      targetPath.endsWith(".jsx")
    ) {
      const geminiKey = loadEnvGeminiKey();
      const js = transpileTsModule(targetPath, geminiKey);
      res.writeHead(200, {
        "Content-Type": "application/javascript; charset=utf-8",
        "Cache-Control": "no-store",
      });
      res.end(js);
      return;
    }

    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("Not Found");
  } catch (err) {
    console.error("[dev] リクエスト処理エラー:", err);
    res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
    res.end(String(err));
  }
});

server.listen(port, "127.0.0.1", () => {
  console.log("");
  console.log("  MS Spreadsheet 開発サーバー起動完了 (Pure JS / TypeScript)");
  console.log(`  ブラウザで開く: http://localhost:${port}`);
  console.log("  終了するには Ctrl+C を押してください");
  console.log("");
});
