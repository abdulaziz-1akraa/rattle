// Copyright 2026 Abdulaziz Akraa (abdulaziz-1akraa)
// SPDX-License-Identifier: Apache-2.0
'use strict';

const vscode = require('vscode');
const cp = require('child_process');
const fs = require('fs');
const os = require('os');
const path = require('path');

const HEADER_RE = /^(.+?):(\d+):(\d+):\s+(.*)$/;
const SUMMARY_RE = /^.+?:\s+\d+\s+declaration\(s\)\s+admitted\b/;
const TOKEN_RE = /^[^\s"(),.;@{}«»⦃⦄\[\]]+/;

/**
 * Convert a 1-based Unicode code-point column (AnTT convention) into a 0-based
 * UTF-16 character index for VS Code positions.
 */
function codePointColToUtf16(lineText, col1) {
  const target = Math.max(1, col1);
  let cpIndex = 1;
  let u16 = 0;
  while (u16 < lineText.length && cpIndex < target) {
    const code = lineText.codePointAt(u16);
    u16 += code > 0xffff ? 2 : 1;
    cpIndex += 1;
  }
  return u16;
}

/**
 * Convert a 0-based UTF-16 character index from VS Code into a 1-based Unicode
 * code-point column expected by `antt info FILE:LINE:COL`.
 */
function utf16ToCodePointCol(lineText, utf16Offset) {
  const limit = Math.max(0, Math.min(lineText.length, utf16Offset));
  let cpIndex = 1;
  let u16 = 0;
  while (u16 < limit) {
    const code = lineText.codePointAt(u16);
    u16 += code > 0xffff ? 2 : 1;
    cpIndex += 1;
  }
  return cpIndex;
}

function isExecutable(filePath) {
  try {
    const stat = fs.statSync(filePath);
    if (!stat.isFile()) {
      return false;
    }
    if (process.platform !== 'win32') {
      fs.accessSync(filePath, fs.constants.X_OK);
    }
    return true;
  } catch (_) {
    return false;
  }
}

function expandHome(rawPath) {
  if (rawPath === '~') {
    return os.homedir();
  }
  if (rawPath.startsWith('~/') || rawPath.startsWith('~\\')) {
    return path.join(os.homedir(), rawPath.slice(2));
  }
  return rawPath;
}

/**
 * Resolve the `antt` executable path. Honors explicit user configuration first,
 * checks PATH when set to `"antt"`, and searches ancestor directories for a
 * local release build (`antt/target/release/antt` or `target/release/antt`).
 */
function resolveExecutablePath(configuredPath, hintFilePath, workspaceFolders) {
  const raw = (configuredPath || 'antt').trim() || 'antt';
  const expanded = expandHome(raw);
  if (raw !== 'antt') {
    return expanded;
  }

  const binName = process.platform === 'win32' ? 'antt.exe' : 'antt';
  const pathEntries = (process.env.PATH || '').split(path.delimiter).filter(Boolean);
  for (const dir of pathEntries) {
    const candidate = path.join(dir, binName);
    if (isExecutable(candidate)) {
      return candidate;
    }
  }

  const roots = [];
  if (hintFilePath) {
    roots.push(path.dirname(hintFilePath));
  }
  if (Array.isArray(workspaceFolders)) {
    for (const folder of workspaceFolders) {
      if (folder && folder.uri && folder.uri.fsPath) {
        roots.push(folder.uri.fsPath);
      }
    }
  }

  const visited = new Set();
  for (const startDir of roots) {
    let dir = path.resolve(startDir);
    while (!visited.has(dir)) {
      visited.add(dir);
      const candidates = [
        path.join(dir, 'antt', 'target', 'release', binName),
        path.join(dir, 'target', 'release', binName)
      ];
      for (const candidate of candidates) {
        if (isExecutable(candidate)) {
          return candidate;
        }
      }
      const parent = path.dirname(dir);
      if (parent === dir) {
        break;
      }
      dir = parent;
    }
  }

  return 'antt';
}

function classifyHeadline(headline) {
  if (/^goal\b/.test(headline)) {
    return {
      severity: vscode.DiagnosticSeverity.Information,
      code: 'Goal'
    };
  }
  const warnMatch = /^(UnusedUse|Unsolved|CoveredName|Caught):\s*/.exec(headline);
  if (warnMatch) {
    return {
      severity: vscode.DiagnosticSeverity.Warning,
      code: warnMatch[1]
    };
  }
  const infoMatch = /^(Note|ImportChanged|ProjectChanged|ImportHasHoles):\s*/.exec(headline);
  if (infoMatch) {
    return {
      severity: vscode.DiagnosticSeverity.Information,
      code: infoMatch[1]
    };
  }
  const errMatch = /^([A-Z][A-Za-z0-9_]*):\s*/.exec(headline);
  if (errMatch) {
    return {
      severity: vscode.DiagnosticSeverity.Error,
      code: errMatch[1]
    };
  }
  return {
    severity: vscode.DiagnosticSeverity.Error,
    code: undefined
  };
}

function normalizePathForCompare(filePath, baseDir) {
  const resolved = baseDir ? path.resolve(baseDir, filePath) : path.resolve(filePath);
  try {
    return fs.realpathSync(resolved);
  } catch (_) {
    return resolved;
  }
}

/**
 * Parse `antt check` stdout and stderr into VS Code diagnostics for `targetFilePath`.
 */
function parseCheckOutput(stdout, stderr, targetFilePath, document, exitCode, cwd) {
  const combined = [stdout || '', stderr || ''].filter(Boolean).join('\n');
  const lines = combined.split(/\r?\n/);

  const entries = [];
  const topLevelNotes = [];
  let current = null;
  let pendingBlanks = [];

  const flushCurrent = () => {
    if (current) {
      entries.push(current);
      current = null;
    }
    pendingBlanks = [];
  };

  for (const line of lines) {
    const header = HEADER_RE.exec(line);
    if (header) {
      flushCurrent();
      current = {
        file: header[1],
        line1: parseInt(header[2], 10) || 1,
        col1: parseInt(header[3], 10) || 1,
        headline: header[4],
        bodyLines: []
      };
      continue;
    }

    if (SUMMARY_RE.test(line)) {
      flushCurrent();
      continue;
    }

    const fatalMatch = /^antt:\s+(.*)$/.exec(line);
    if (fatalMatch) {
      flushCurrent();
      topLevelNotes.push(fatalMatch[1]);
      continue;
    }

    if (current) {
      if (line.trim() === '') {
        pendingBlanks.push('');
      } else if (/^[ \t]+/.test(line)) {
        if (pendingBlanks.length > 0) {
          current.bodyLines.push(...pendingBlanks);
          pendingBlanks = [];
        }
        current.bodyLines.push(line);
      } else {
        flushCurrent();
      }
    }
  }
  flushCurrent();

  const targetNorm = normalizePathForCompare(targetFilePath, cwd);
  const diagnostics = [];

  for (const entry of entries) {
    const entryNorm = normalizePathForCompare(entry.file, cwd);
    const sameFile = entryNorm === targetNorm;
    const { severity, code } = classifyHeadline(entry.headline);
    const fullText = entry.bodyLines.length > 0
      ? entry.headline + '\n' + entry.bodyLines.join('\n')
      : entry.headline;

    let range;
    let message = fullText;

    if (sameFile) {
      let lineIdx = Math.max(0, entry.line1 - 1);
      if (document && typeof document.lineCount === 'number' && document.lineCount > 0) {
        if (lineIdx >= document.lineCount) {
          lineIdx = document.lineCount - 1;
        }
        const lineText = document.lineAt(lineIdx).text;
        const startChar = codePointColToUtf16(lineText, entry.col1);
        const tokenMatch = TOKEN_RE.exec(lineText.slice(startChar));
        const endChar = tokenMatch
          ? startChar + tokenMatch[0].length
          : Math.min(lineText.length, startChar + 1);
        range = new vscode.Range(lineIdx, startChar, lineIdx, Math.max(startChar, endChar));
      } else {
        const startChar = Math.max(0, entry.col1 - 1);
        range = new vscode.Range(lineIdx, startChar, lineIdx, startChar + 1);
      }
    } else {
      range = new vscode.Range(0, 0, 0, 1);
      message = `[${entry.file}:${entry.line1}:${entry.col1}] ${fullText}`;
    }

    const diag = new vscode.Diagnostic(range, message, severity);
    diag.source = 'antt';
    if (code) {
      diag.code = code;
    }
    diagnostics.push(diag);
  }

  if (diagnostics.length === 0 && typeof exitCode === 'number' && exitCode !== 0) {
    const fallbackMsg = topLevelNotes.length > 0
      ? topLevelNotes.join('\n')
      : (combined.trim() || `antt check exited with status ${exitCode}`);
    const diag = new vscode.Diagnostic(
      new vscode.Range(0, 0, 0, 1),
      fallbackMsg,
      vscode.DiagnosticSeverity.Error
    );
    diag.source = 'antt';
    diagnostics.push(diag);
  }

  return diagnostics;
}

/**
 * Format an `antt info --json` hover record using the same layout as `antt lsp`.
 */
function formatInfoHover(hoverObj) {
  if (!hoverObj || typeof hoverObj.declared !== 'string') {
    return null;
  }
  let md = '```antt\n' + hoverObj.declared + '\n```';
  if (hoverObj.instantiated && hoverObj.instantiated !== hoverObj.declared) {
    md += '\n\nat this use:\n```antt\n' + hoverObj.instantiated + '\n```';
  }
  if (hoverObj.context) {
    md += '\n\ncontext:\n```antt\n' + hoverObj.context + '\n```';
  }
  if (hoverObj.doc) {
    md += '\n\n' + hoverObj.doc;
  }
  return md;
}

function utf8SpanToRange(document, byteSpan) {
  if (!document || !Array.isArray(byteSpan) || byteSpan.length !== 2) {
    return undefined;
  }
  if (typeof document.getText !== 'function' || typeof document.positionAt !== 'function') {
    return undefined;
  }
  const text = document.getText();
  const buf = Buffer.from(text, 'utf8');
  const startByte = Math.max(0, Math.min(buf.length, byteSpan[0]));
  const endByte = Math.max(startByte, Math.min(buf.length, byteSpan[1]));
  const startUtf16 = buf.subarray(0, startByte).toString('utf8').length;
  const endUtf16 = startUtf16 + buf.subarray(startByte, endByte).toString('utf8').length;
  return new vscode.Range(document.positionAt(startUtf16), document.positionAt(endUtf16));
}

let outputChannel = null;
let diagnosticCollection = null;
let lspClient = null;
let lspActive = false;
let modeDisposables = [];
const pendingChecks = new Map();
const cachedDiagnostics = new Map();
let resolvedBinaryCache = null;
let warnedMissingBinary = false;

function getWorkingDirectory(filePath) {
  const uri = vscode.Uri.file(filePath);
  if (vscode.workspace && typeof vscode.workspace.getWorkspaceFolder === 'function') {
    const folder = vscode.workspace.getWorkspaceFolder(uri);
    if (folder && folder.uri && folder.uri.fsPath) {
      return folder.uri.fsPath;
    }
  }
  return path.dirname(filePath);
}

function getExecutable(hintFilePath) {
  const config = vscode.workspace.getConfiguration('antt');
  const configured = config.get('executablePath', 'antt');
  if (resolvedBinaryCache && configured === 'antt') {
    return resolvedBinaryCache;
  }
  const resolved = resolveExecutablePath(
    configured,
    hintFilePath,
    vscode.workspace.workspaceFolders
  );
  if (configured === 'antt' && resolved !== 'antt') {
    resolvedBinaryCache = resolved;
    if (outputChannel) {
      outputChannel.appendLine(`[AnTT] Auto-detected antt executable: ${resolved}`);
    }
  }
  return resolved;
}

function cancelPendingCheck(uriKey) {
  const prev = pendingChecks.get(uriKey);
  if (prev && prev.child) {
    try {
      prev.child.kill();
    } catch (_) {
      // Ignore already-exited child process.
    }
  }
  pendingChecks.delete(uriKey);
}

async function stopActiveMode() {
  for (const key of Array.from(pendingChecks.keys())) {
    cancelPendingCheck(key);
  }
  for (const disp of modeDisposables) {
    try {
      disp.dispose();
    } catch (_) {
      // Ignore disposal errors during shutdown.
    }
  }
  modeDisposables = [];

  if (diagnosticCollection) {
    diagnosticCollection.clear();
  }
  cachedDiagnostics.clear();

  const client = lspClient;
  lspClient = null;
  lspActive = false;
  if (client && typeof client.stop === 'function') {
    try {
      await client.stop();
    } catch (_) {
      // Ignore stop failures if server already exited.
    }
  }
}

function runCheck(document, channelOnly) {
  if (!document || document.languageId !== 'antt' || document.uri.scheme !== 'file') {
    return Promise.resolve();
  }

  const filePath = document.uri.fsPath;
  const uriKey = document.uri.toString();
  const prev = pendingChecks.get(uriKey);
  const seq = prev ? prev.seq + 1 : 1;
  if (prev && prev.child) {
    try {
      prev.child.kill();
    } catch (_) {
      // Ignore already-exited child process.
    }
  }

  const bin = getExecutable(filePath);
  const cwd = getWorkingDirectory(filePath);
  if (outputChannel) {
    outputChannel.appendLine(`[AnTT] Running: ${bin} check ${filePath}`);
  }

  return new Promise((resolve) => {
    const child = cp.execFile(
      bin,
      ['check', filePath],
      {
        cwd,
        env: Object.assign({}, process.env, { TERM: 'dumb' }),
        maxBuffer: 16 * 1024 * 1024,
        timeout: 120000
      },
      (err, stdout, stderr) => {
        const latest = pendingChecks.get(uriKey);
        if (!latest || latest.seq !== seq) {
          resolve();
          return;
        }
        pendingChecks.set(uriKey, { seq, child: null });

        if (err && err.code === 'ENOENT') {
          if (outputChannel) {
            outputChannel.appendLine(
              `[AnTT] Executable not found: "${bin}". Configure "antt.executablePath" or add antt to PATH.`
            );
          }
          if (!warnedMissingBinary) {
            warnedMissingBinary = true;
            vscode.window.showWarningMessage(
              `AnTT executable "${bin}" was not found. Set "antt.executablePath" in settings or add antt to PATH.`
            );
          }
          resolve();
          return;
        }

        if (err && err.killed) {
          resolve();
          return;
        }

        if (outputChannel) {
          if (stdout && stdout.trim()) {
            outputChannel.appendLine(stdout.trimEnd());
          }
          if (stderr && stderr.trim()) {
            outputChannel.appendLine(stderr.trimEnd());
          }
        }

        if (!channelOnly && diagnosticCollection) {
          const exitCode = err ? (typeof err.code === 'number' ? err.code : 1) : 0;
          const diagnostics = parseCheckOutput(stdout, stderr, filePath, document, exitCode, cwd);
          diagnosticCollection.set(document.uri, diagnostics);
          cachedDiagnostics.set(uriKey, diagnostics);
        }
        resolve();
      }
    );

    pendingChecks.set(uriKey, { seq, child });
  });
}

function provideFallbackHover(document, position, cancellationToken) {
  if (!document || document.languageId !== 'antt' || document.uri.scheme !== 'file') {
    return Promise.resolve(null);
  }

  const uriKey = document.uri.toString();
  const diagsHere = (cachedDiagnostics.get(uriKey) || []).filter(
    (d) => d.range && typeof d.range.contains === 'function' && d.range.contains(position)
  );

  const fallbackFromDiagnostics = () => {
    if (diagsHere.length === 0) {
      return null;
    }
    const blocks = diagsHere.map((d) => '```antt\n' + d.message + '\n```');
    const md = new vscode.MarkdownString(blocks.join('\n\n'));
    return new vscode.Hover(md, diagsHere[0].range);
  };

  if (document.isDirty) {
    return Promise.resolve(fallbackFromDiagnostics());
  }

  const filePath = document.uri.fsPath;
  const lineText = document.lineAt(position.line).text;
  const line1 = position.line + 1;
  const col1 = utf16ToCodePointCol(lineText, position.character);
  const targetSpec = `${filePath}:${line1}:${col1}`;
  const bin = getExecutable(filePath);
  const cwd = getWorkingDirectory(filePath);

  return new Promise((resolve) => {
    let settled = false;
    const finish = (result) => {
      if (!settled) {
        settled = true;
        resolve(result);
      }
    };

    const child = cp.execFile(
      bin,
      ['info', '--json', targetSpec],
      {
        cwd,
        env: Object.assign({}, process.env, { TERM: 'dumb' }),
        maxBuffer: 8 * 1024 * 1024,
        timeout: 5000
      },
      (err, stdout) => {
        if (cancellationToken && cancellationToken.isCancellationRequested) {
          finish(null);
          return;
        }
        if (!err || typeof stdout === 'string') {
          const jsonLine = (stdout || '')
            .split(/\r?\n/)
            .find((l) => l.trim().startsWith('{'));
          if (jsonLine) {
            try {
              const payload = JSON.parse(jsonLine);
              const mdText = formatInfoHover(payload.hover);
              if (mdText) {
                const range = payload.hover && payload.hover.span
                  ? utf8SpanToRange(document, payload.hover.span)
                  : undefined;
                finish(new vscode.Hover(new vscode.MarkdownString(mdText), range));
                return;
              }
            } catch (_) {
              // Fall back to cached diagnostics if JSON output cannot be parsed.
            }
          }
        }
        finish(fallbackFromDiagnostics());
      }
    );

    if (cancellationToken && typeof cancellationToken.onCancellationRequested === 'function') {
      const sub = cancellationToken.onCancellationRequested(() => {
        try {
          child.kill();
        } catch (_) {
          // Ignore already-exited child process.
        }
        sub.dispose();
        finish(null);
      });
    }
  });
}

async function tryStartLsp() {
  let lc = null;
  try {
    lc = require('vscode-languageclient/node');
  } catch (_) {
    if (outputChannel) {
      outputChannel.appendLine(
        '[AnTT] vscode-languageclient/node not installed; running in zero-dependency CLI mode (antt check + antt info).'
      );
    }
    return false;
  }

  const activeDoc = vscode.window.activeTextEditor
    ? vscode.window.activeTextEditor.document
    : null;
  const hintPath = activeDoc && activeDoc.uri && activeDoc.uri.scheme === 'file'
    ? activeDoc.uri.fsPath
    : null;
  const bin = getExecutable(hintPath);

  const serverOptions = {
    command: bin,
    args: ['lsp'],
    options: {
      env: Object.assign({}, process.env, { TERM: 'dumb' })
    }
  };

  const clientOptions = {
    documentSelector: [{ scheme: 'file', language: 'antt' }],
    outputChannel
  };

  try {
    const client = new lc.LanguageClient(
      'antt',
      'AnTT Language Server',
      serverOptions,
      clientOptions
    );
    const startRes = client.start();
    if (startRes && typeof startRes.then === 'function') {
      await startRes;
    } else if (startRes && typeof startRes.dispose === 'function') {
      modeDisposables.push(startRes);
    }
    lspClient = client;
    lspActive = true;
    if (outputChannel) {
      outputChannel.appendLine(`[AnTT] Language server active: ${bin} lsp`);
    }
    return true;
  } catch (err) {
    lspClient = null;
    lspActive = false;
    if (outputChannel) {
      outputChannel.appendLine(
        `[AnTT] Failed to start 'antt lsp' (${err && err.message ? err.message : err}); falling back to CLI mode.`
      );
    }
    return false;
  }
}

function startCliFallback() {
  lspActive = false;
  modeDisposables.push(
    vscode.workspace.onDidOpenTextDocument((doc) => {
      runCheck(doc, false);
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      runCheck(doc, false);
    }),
    vscode.workspace.onDidCloseTextDocument((doc) => {
      const uriKey = doc.uri.toString();
      cancelPendingCheck(uriKey);
      if (diagnosticCollection) {
        diagnosticCollection.delete(doc.uri);
      }
      cachedDiagnostics.delete(uriKey);
    }),
    vscode.languages.registerHoverProvider(
      { scheme: 'file', language: 'antt' },
      { provideHover: provideFallbackHover }
    )
  );

  for (const doc of vscode.workspace.textDocuments || []) {
    if (doc.languageId === 'antt' && doc.uri.scheme === 'file') {
      runCheck(doc, false);
    }
  }
}

async function startLanguageSupport() {
  await stopActiveMode();
  resolvedBinaryCache = null;
  warnedMissingBinary = false;

  const config = vscode.workspace.getConfiguration('antt');
  const enableLsp = config.get('enableLsp', true);

  if (enableLsp) {
    const started = await tryStartLsp();
    if (started) {
      return;
    }
  } else if (outputChannel) {
    outputChannel.appendLine(
      '[AnTT] LSP disabled via antt.enableLsp; running in CLI mode (antt check + antt info).'
    );
  }

  startCliFallback();
}

async function activate(context) {
  outputChannel = vscode.window.createOutputChannel('AnTT');
  diagnosticCollection = vscode.languages.createDiagnosticCollection('antt');
  context.subscriptions.push(outputChannel, diagnosticCollection);

  context.subscriptions.push(
    vscode.commands.registerCommand('antt.checkCurrentFile', async () => {
      const editor = vscode.window.activeTextEditor;
      if (!editor || editor.document.languageId !== 'antt') {
        vscode.window.showInformationMessage('Open an AnTT (.antt) file to run antt check.');
        return;
      }
      if (editor.document.isDirty) {
        await editor.document.save();
      }
      if (lspActive && outputChannel) {
        outputChannel.show(true);
      }
      await runCheck(editor.document, lspActive);
    }),
    vscode.commands.registerCommand('antt.restartServer', async () => {
      if (outputChannel) {
        outputChannel.appendLine('[AnTT] Restarting AnTT language support...');
      }
      await startLanguageSupport();
    }),
    vscode.commands.registerCommand('antt.showOutput', () => {
      if (outputChannel) {
        outputChannel.show(true);
      }
    }),
    vscode.workspace.onDidChangeConfiguration((event) => {
      if (
        event.affectsConfiguration('antt.executablePath') ||
        event.affectsConfiguration('antt.enableLsp')
      ) {
        startLanguageSupport();
      }
    })
  );

  await startLanguageSupport();
}

function deactivate() {
  return stopActiveMode();
}

module.exports = {
  activate,
  deactivate,
  _internal: {
    codePointColToUtf16,
    utf16ToCodePointCol,
    resolveExecutablePath,
    classifyHeadline,
    parseCheckOutput,
    formatInfoHover,
    utf8SpanToRange
  }
};
