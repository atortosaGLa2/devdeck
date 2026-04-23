'use client'

import { useState, useEffect } from 'react'
import useSWR from 'swr'
import { Save, Eye, EyeOff, Loader2, CheckCircle, XCircle, RefreshCcw } from 'lucide-react'
import { api } from '@/lib/api'
import type { AppConfig } from '@/types'
import { cn } from '@/lib/utils'

const fetcher = (url: string) => api.get<AppConfig>(url)

// Input de contraseña con toggle de visibilidad
function PasswordInput({
  value,
  onChange,
  placeholder,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
}) {
  const [visible, setVisible] = useState(false)

  return (
    <div className="flex items-center gap-2 px-3 py-2 rounded border border-matrix-border bg-matrix-surface hover:border-matrix-border-2 transition-all duration-150 focus-within:border-matrix-green/40">
      <input
        type={visible ? 'text' : 'password'}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className="flex-1 bg-transparent text-sm font-mono text-matrix-text placeholder:text-matrix-muted outline-none"
        autoComplete="off"
        spellCheck={false}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        className="text-matrix-muted hover:text-matrix-text transition-colors duration-150"
      >
        {visible ? (
          <EyeOff className="w-3.5 h-3.5" strokeWidth={1.5} />
        ) : (
          <Eye className="w-3.5 h-3.5" strokeWidth={1.5} />
        )}
      </button>
    </div>
  )
}

// Input de texto normal
function TextInput({
  value,
  onChange,
  placeholder,
  mono = false,
}: {
  value: string
  onChange: (v: string) => void
  placeholder?: string
  mono?: boolean
}) {
  return (
    <input
      type="text"
      value={value}
      onChange={(e) => onChange(e.target.value)}
      placeholder={placeholder}
      className={cn(
        'w-full px-3 py-2 rounded border border-matrix-border bg-matrix-surface text-sm text-matrix-text placeholder:text-matrix-muted outline-none',
        'hover:border-matrix-border-2 focus:border-matrix-green/40 transition-all duration-150',
        mono ? 'font-mono' : 'font-ui',
      )}
      autoComplete="off"
      spellCheck={false}
    />
  )
}

// Badge de estado de conexión con servicio
function ConnectionBadge({
  url,
  label,
}: {
  url: string | null
  label: string
}) {
  const [status, setStatus] = useState<'idle' | 'checking' | 'ok' | 'error'>('idle')

  const check = async () => {
    if (!url) return
    setStatus('checking')
    try {
      const res = await fetch(`${process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000'}/api/health/${label.toLowerCase()}`, {
        cache: 'no-store',
      })
      setStatus(res.ok ? 'ok' : 'error')
    } catch {
      setStatus('error')
    }
  }

  return (
    <div className="flex items-center gap-2">
      {status === 'idle' && (
        <button
          onClick={check}
          className="flex items-center gap-1 text-xs text-matrix-muted hover:text-matrix-text font-ui transition-colors duration-150"
        >
          <RefreshCcw className="w-3 h-3" strokeWidth={1.5} />
          Probar conexión
        </button>
      )}
      {status === 'checking' && (
        <span className="flex items-center gap-1 text-xs text-matrix-muted font-ui">
          <Loader2 className="w-3 h-3 animate-spin" strokeWidth={1.5} />
          Verificando…
        </span>
      )}
      {status === 'ok' && (
        <span className="flex items-center gap-1 text-xs text-matrix-green font-ui">
          <CheckCircle className="w-3 h-3" strokeWidth={1.5} />
          Conectado
        </span>
      )}
      {status === 'error' && (
        <span className="flex items-center gap-1 text-xs text-matrix-error font-ui">
          <XCircle className="w-3 h-3" strokeWidth={1.5} />
          Sin conexión
        </span>
      )}
      {status !== 'idle' && (
        <button
          onClick={() => setStatus('idle')}
          className="text-[10px] text-matrix-muted hover:text-matrix-text font-ui"
        >
          ↺
        </button>
      )}
    </div>
  )
}

// Sección de configuración
function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="glass rounded-xl p-5 space-y-4">
      <h2 className="text-xs text-matrix-muted font-ui uppercase tracking-widest border-b border-matrix-border pb-2">
        {title}
      </h2>
      {children}
    </div>
  )
}

function Field({ label, hint, children }: { label: string; hint?: string; children: React.ReactNode }) {
  return (
    <div className="space-y-1.5">
      <label className="text-sm font-ui text-matrix-text">{label}</label>
      {children}
      {hint && <p className="text-xs text-matrix-muted font-ui">{hint}</p>}
    </div>
  )
}

export default function SettingsPage() {
  const { data: config, isLoading } = useSWR<AppConfig>('/api/config', fetcher)

  const [form, setForm] = useState<AppConfig>({
    github_token: '',
    gitea_url: '',
    gitea_token: '',
    cache_ttl: 300,
    clone_base_path: '/repos',
  })

  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)
  const [error, setError] = useState<string | null>(null)

  // Rellena el formulario con la config cargada
  useEffect(() => {
    if (config) setForm(config)
  }, [config])

  const handleSave = async () => {
    setSaving(true)
    setError(null)
    setSaved(false)
    try {
      await api.put('/api/config', form)
      setSaved(true)
      setTimeout(() => setSaved(false), 3000)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Error guardando configuración')
    } finally {
      setSaving(false)
    }
  }

  const update = (key: keyof AppConfig) => (value: string | number) =>
    setForm((prev) => ({ ...prev, [key]: value }))

  if (isLoading) {
    return (
      <div className="space-y-6 max-w-2xl">
        {[1, 2, 3].map((i) => (
          <div key={i} className="glass rounded-xl p-5 space-y-4">
            <div className="h-4 w-32 shimmer rounded" />
            <div className="h-10 shimmer rounded" />
            <div className="h-10 shimmer rounded" />
          </div>
        ))}
      </div>
    )
  }

  return (
    <div className="space-y-6 max-w-2xl">
      {/* Cabecera */}
      <div>
        <h1 className="text-xl font-mono font-bold text-matrix-text">Configuración</h1>
        <p className="text-sm text-matrix-muted font-ui mt-1">
          Gestiona tus tokens, fuentes de datos y preferencias de DevDeck.
        </p>
      </div>

      {/* GitHub */}
      <Section title="GitHub">
        <Field
          label="Personal Access Token"
          hint="Necesita permisos: repo, read:user, read:org"
        >
          <PasswordInput
            value={form.github_token}
            onChange={update('github_token')}
            placeholder="ghp_xxxxxxxxxxxxxxxxxxxx"
          />
        </Field>
        <ConnectionBadge url={form.github_token || null} label="GitHub" />
      </Section>

      {/* Gitea */}
      <Section title="Gitea">
        <Field label="URL de instancia">
          <TextInput
            value={form.gitea_url}
            onChange={update('gitea_url')}
            placeholder="https://git.mi-empresa.com"
            mono
          />
        </Field>
        <Field
          label="Access Token"
          hint="Genera uno en: Ajustes de usuario → Aplicaciones"
        >
          <PasswordInput
            value={form.gitea_token}
            onChange={update('gitea_token')}
            placeholder="xxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxxx"
          />
        </Field>
        <ConnectionBadge url={form.gitea_url || null} label="Gitea" />
      </Section>

      {/* Caché y rutas */}
      <Section title="Caché y almacenamiento">
        <Field
          label={`TTL de caché: ${form.cache_ttl}s`}
          hint="Tiempo de vida de la caché de repos (60s – 3600s)"
        >
          <div className="flex items-center gap-4">
            <input
              type="range"
              min={60}
              max={3600}
              step={60}
              value={form.cache_ttl}
              onChange={(e) => update('cache_ttl')(parseInt(e.target.value))}
              className="flex-1 accent-matrix-green"
            />
            <span className="font-mono text-sm text-matrix-green w-16 text-right">
              {form.cache_ttl >= 3600
                ? `${form.cache_ttl / 3600}h`
                : form.cache_ttl >= 60
                  ? `${form.cache_ttl / 60}m`
                  : `${form.cache_ttl}s`}
            </span>
          </div>
        </Field>

        <Field
          label="Ruta base de clones"
          hint="Directorio donde se clonarán los repos"
        >
          <TextInput
            value={form.clone_base_path}
            onChange={update('clone_base_path')}
            placeholder="/home/user/repos"
            mono
          />
        </Field>
      </Section>

      {/* Botón guardar */}
      <div className="flex items-center gap-3">
        <button
          onClick={handleSave}
          disabled={saving}
          className={cn(
            'flex items-center gap-2 px-4 py-2 rounded border text-sm font-ui transition-all duration-150',
            saving
              ? 'border-matrix-border text-matrix-muted cursor-not-allowed'
              : 'border-matrix-green text-matrix-green hover:bg-matrix-green/10',
          )}
        >
          {saving ? (
            <Loader2 className="w-3.5 h-3.5 animate-spin" strokeWidth={1.5} />
          ) : (
            <Save className="w-3.5 h-3.5" strokeWidth={1.5} />
          )}
          {saving ? 'Guardando…' : 'Guardar configuración'}
        </button>

        {saved && (
          <span className="flex items-center gap-1.5 text-sm text-matrix-green font-ui">
            <CheckCircle className="w-3.5 h-3.5" strokeWidth={1.5} />
            Guardado correctamente
          </span>
        )}

        {error && (
          <span className="text-sm text-matrix-error font-ui">{error}</span>
        )}
      </div>
    </div>
  )
}
