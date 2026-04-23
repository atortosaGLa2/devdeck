'use client'

import { useState } from 'react'
import { Folder, FolderOpen, File, ChevronRight } from 'lucide-react'
import type { FileNode } from '@/types'
import { cn } from '@/lib/utils'

interface FileTreeNodeProps {
  node: FileNode
  depth: number
  onFileClick: (node: FileNode) => void
  selectedPath?: string
}

function FileTreeNode({ node, depth, onFileClick, selectedPath }: FileTreeNodeProps) {
  const [open, setOpen] = useState(depth === 0)
  const isDir = node.type === 'dir'
  const isSelected = node.path === selectedPath

  const handleClick = () => {
    if (isDir) {
      setOpen((v) => !v)
    } else {
      onFileClick(node)
    }
  }

  return (
    <div>
      <button
        onClick={handleClick}
        className={cn(
          'flex items-center gap-1.5 w-full text-left py-1 px-2 rounded text-sm font-ui transition-all duration-100',
          'hover:bg-matrix-surface-2',
          isSelected && 'bg-matrix-surface-2 text-matrix-green border border-matrix-border',
          !isSelected && 'text-matrix-text',
        )}
        style={{ paddingLeft: `${8 + depth * 16}px` }}
      >
        {/* Chevron para carpetas */}
        {isDir ? (
          <ChevronRight
            className={cn(
              'w-3 h-3 shrink-0 text-matrix-muted transition-transform duration-150',
              open && 'rotate-90',
            )}
            strokeWidth={1.5}
          />
        ) : (
          <span className="w-3" />
        )}

        {/* Icono */}
        {isDir ? (
          open ? (
            <FolderOpen className="w-3.5 h-3.5 shrink-0 text-matrix-warning" strokeWidth={1.5} />
          ) : (
            <Folder className="w-3.5 h-3.5 shrink-0 text-matrix-warning" strokeWidth={1.5} />
          )
        ) : (
          <File className="w-3.5 h-3.5 shrink-0 text-matrix-muted" strokeWidth={1.5} />
        )}

        {/* Nombre */}
        <span className="truncate">{node.name}</span>
      </button>

      {/* Hijos recursivos */}
      {isDir && open && node.children && (
        <div>
          {node.children.map((child) => (
            <FileTreeNode
              key={child.path}
              node={child}
              depth={depth + 1}
              onFileClick={onFileClick}
              selectedPath={selectedPath}
            />
          ))}
        </div>
      )}
    </div>
  )
}

interface FileTreeProps {
  nodes: FileNode[]
  onFileClick: (node: FileNode) => void
  selectedPath?: string
  loading?: boolean
}

export function FileTree({ nodes, onFileClick, selectedPath, loading = false }: FileTreeProps) {
  if (loading) {
    return (
      <div className="space-y-1 p-2">
        {Array.from({ length: 8 }).map((_, i) => (
          <div
            key={i}
            className="h-5 shimmer rounded"
            style={{ width: `${40 + Math.random() * 40}%`, marginLeft: `${(i % 3) * 16}px` }}
          />
        ))}
      </div>
    )
  }

  if (nodes.length === 0) {
    return (
      <p className="text-xs text-matrix-muted font-ui text-center py-6">
        Sin archivos disponibles.
      </p>
    )
  }

  return (
    <div className="py-1">
      {nodes.map((node) => (
        <FileTreeNode
          key={node.path}
          node={node}
          depth={0}
          onFileClick={onFileClick}
          selectedPath={selectedPath}
        />
      ))}
    </div>
  )
}
