'use client'

import Editor, { type OnMount } from '@monaco-editor/react'

// Detecta el lenguaje Monaco por extensión de archivo
function detectLanguage(path: string): string {
  const ext = path.split('.').pop()?.toLowerCase() ?? ''
  const map: Record<string, string> = {
    ts: 'typescript',
    tsx: 'typescript',
    js: 'javascript',
    jsx: 'javascript',
    mjs: 'javascript',
    cjs: 'javascript',
    py: 'python',
    go: 'go',
    rs: 'rust',
    java: 'java',
    kt: 'kotlin',
    rb: 'ruby',
    php: 'php',
    swift: 'swift',
    cpp: 'cpp',
    cc: 'cpp',
    c: 'c',
    h: 'c',
    hpp: 'cpp',
    cs: 'csharp',
    sh: 'shell',
    bash: 'shell',
    zsh: 'shell',
    yaml: 'yaml',
    yml: 'yaml',
    json: 'json',
    toml: 'toml',
    md: 'markdown',
    mdx: 'markdown',
    html: 'html',
    htm: 'html',
    css: 'css',
    scss: 'scss',
    sass: 'scss',
    sql: 'sql',
    dockerfile: 'dockerfile',
    tf: 'hcl',
    xml: 'xml',
    svg: 'xml',
    graphql: 'graphql',
    gql: 'graphql',
  }
  return map[ext] ?? 'plaintext'
}

// Tema custom Matrix para Monaco
const MATRIX_THEME = {
  base: 'vs-dark' as const,
  inherit: true,
  rules: [
    { token: 'comment', foreground: '555555', fontStyle: 'italic' },
    { token: 'keyword', foreground: '00cc33' },
    { token: 'string', foreground: '88cc88' },
    { token: 'number', foreground: '00ff41' },
    { token: 'type', foreground: '4ec994' },
    { token: 'class', foreground: '4ec994' },
  ],
  colors: {
    'editor.background': '#0a0a0a',
    'editor.foreground': '#e6e6e6',
    'editor.lineHighlightBackground': '#111111',
    'editor.selectionBackground': '#00ff4133',
    'editorCursor.foreground': '#00ff41',
    'editorLineNumber.foreground': '#333333',
    'editorLineNumber.activeForeground': '#555555',
    'editor.inactiveSelectionBackground': '#00ff411a',
    'scrollbarSlider.background': '#2a2a2a',
    'scrollbarSlider.hoverBackground': '#00ff41',
  },
}

interface MonacoViewerProps {
  content: string
  path: string
  language?: string
}

export function MonacoViewer({ content, path, language }: MonacoViewerProps) {
  const detectedLang = language ?? detectLanguage(path)

  const handleMount: OnMount = (_editor, monaco) => {
    // Registra el tema Matrix al montar el editor
    monaco.editor.defineTheme('matrix', MATRIX_THEME)
    monaco.editor.setTheme('matrix')
  }

  return (
    <div className="rounded-lg overflow-hidden border border-matrix-border">
      {/* Barra de título del archivo */}
      <div className="flex items-center gap-2 px-3 py-2 bg-matrix-surface border-b border-matrix-border">
        <span className="text-xs font-mono text-matrix-muted truncate">{path}</span>
        <span className="ml-auto text-[10px] font-ui text-matrix-muted-2 shrink-0 capitalize">
          {detectedLang}
        </span>
      </div>

      <Editor
        height="500px"
        language={detectedLang}
        value={content}
        theme="matrix"
        onMount={handleMount}
        options={{
          readOnly: true,
          minimap: { enabled: false },
          fontSize: 13,
          fontFamily: 'JetBrains Mono, Fira Code, monospace',
          lineNumbers: 'on',
          scrollBeyondLastLine: false,
          wordWrap: 'on',
          renderLineHighlight: 'line',
          selectOnLineNumbers: true,
          folding: true,
          contextmenu: false,
          scrollbar: {
            verticalScrollbarSize: 4,
            horizontalScrollbarSize: 4,
          },
        }}
      />
    </div>
  )
}
