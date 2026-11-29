import { createContext, useCallback, useContext, useEffect, useRef, useState, type ReactNode } from 'react'
import { AlertTriangle, CheckCircle2, Inbox, X, XCircle, type LucideIcon } from 'lucide-react'

export const input = 'mt-1 block w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 focus:border-blue-700 focus:outline-none focus:ring-2 focus:ring-blue-200'
export const label = 'block text-sm font-medium text-slate-700'
export const primary = 'inline-flex items-center justify-center gap-2 rounded-md bg-blue-800 px-4 py-2.5 text-sm font-semibold text-white hover:bg-blue-900 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-wait disabled:opacity-60'
export const secondary = 'inline-flex items-center justify-center gap-2 rounded-md border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 disabled:cursor-not-allowed disabled:opacity-50'
export const link = 'font-medium text-blue-800 underline-offset-2 hover:underline focus-visible:outline focus-visible:outline-2 focus-visible:outline-blue-700'
export const panel = 'rounded-lg border border-slate-200 bg-white shadow-sm'
export const th = 'px-4 py-3 text-xs font-semibold uppercase tracking-wide text-slate-500'
export const td = 'px-4 py-3'

/* ---------- Formatadores (apenas apresentação; nenhum cálculo de regra) ---------- */

export const dinheiro = (valor: number | null | undefined) =>
  valor == null ? '—' : valor.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' })

/** "2026-11-29" ou ISO completo → "29/11/2026". Datas puras não sofrem ajuste de fuso. */
export function data(valor: string | null | undefined) {
  if (!valor) return '—'
  const pura = /^(\d{4})-(\d{2})-(\d{2})$/.exec(valor)
  if (pura) return `${pura[3]}/${pura[2]}/${pura[1]}`
  const d = new Date(valor)
  return Number.isNaN(d.getTime()) ? valor : d.toLocaleDateString('pt-BR')
}

export function dataHora(valor: string | null | undefined) {
  if (!valor) return '—'
  const d = new Date(valor)
  return Number.isNaN(d.getTime()) ? valor : d.toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })
}

export const chaveEmBlocos = (chave: string | null | undefined) =>
  chave ? chave.replace(/\D/g, '').replace(/(\d{4})(?=\d)/g, '$1 ') : '—'

export function documentoFormatado(doc: string) {
  const d = doc.replace(/\D/g, '')
  if (d.length === 14) return d.replace(/^(\d{2})(\d{3})(\d{3})(\d{4})(\d{2})$/, '$1.$2.$3/$4-$5')
  if (d.length === 11) return d.replace(/^(\d{3})(\d{3})(\d{3})(\d{2})$/, '$1.$2.$3-$4')
  return doc
}

export function iniciais(nome: string) {
  const partes = nome.trim().split(/\s+/).filter(p => p.length > 2 || /^[A-ZÀ-Ú]/.test(p))
  const letras = (partes.length > 1 ? partes[0][0] + partes[1][0] : nome.trim().slice(0, 2))
  return letras.toUpperCase()
}

/* ---------- Status ---------- */

export const statusLabels: Record<string, string> = {
  ABERTO: 'Aberto', EM_COTACAO: 'Em cotação', CONTRATADO: 'Contratado', COLETADO: 'Coletado',
  EM_TRANSITO: 'Em trânsito', ENTREGUE: 'Entregue', CANCELADO: 'Cancelado',
}
const statusCores: Record<string, string> = {
  ABERTO: 'bg-slate-100 text-slate-700 ring-slate-300',
  EM_COTACAO: 'bg-blue-50 text-blue-800 ring-blue-200',
  CONTRATADO: 'bg-indigo-50 text-indigo-800 ring-indigo-200',
  COLETADO: 'bg-amber-50 text-amber-800 ring-amber-300',
  EM_TRANSITO: 'bg-orange-50 text-orange-800 ring-orange-300',
  ENTREGUE: 'bg-green-50 text-green-800 ring-green-300',
  CANCELADO: 'bg-red-50 text-red-700 ring-red-200',
}
const badgeBase = 'inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset'

export function StatusBadge({ status }: { status: string }) {
  return <span className={`${badgeBase} ${statusCores[status] ?? statusCores.ABERTO}`}>{statusLabels[status] ?? status}</span>
}
export function AtrasadoBadge() {
  return <span className={`${badgeBase} bg-red-50 font-semibold text-red-700 ring-red-300`}><AlertTriangle aria-hidden className="h-3.5 w-3.5" />Atrasado</span>
}
export function Badge({ children, cor = 'slate' }: { children: ReactNode; cor?: 'slate' | 'blue' | 'green' | 'red' | 'indigo' | 'amber' }) {
  const cores = {
    slate: 'bg-slate-100 text-slate-700 ring-slate-300', blue: 'bg-blue-50 text-blue-800 ring-blue-200',
    green: 'bg-green-50 text-green-800 ring-green-300', red: 'bg-red-50 text-red-700 ring-red-200',
    indigo: 'bg-indigo-50 text-indigo-800 ring-indigo-200', amber: 'bg-amber-50 text-amber-800 ring-amber-300',
  }
  return <span className={`${badgeBase} ${cores[cor]}`}>{children}</span>
}

export function Avatar({ nome, tamanho = 'md' }: { nome: string; tamanho?: 'sm' | 'md' }) {
  return <span aria-hidden className={`inline-flex shrink-0 items-center justify-center rounded-full bg-blue-100 font-semibold text-blue-900 ${tamanho === 'sm' ? 'h-8 w-8 text-xs' : 'h-9 w-9 text-sm'}`}>{iniciais(nome)}</span>
}

/* ---------- Estrutura ---------- */

export function Mensagem({ texto, sucesso = false }: { texto: string; sucesso?: boolean }) {
  if (!texto) return null
  return <div role={sucesso ? 'status' : 'alert'} className={`mt-5 flex items-start gap-2 rounded-md border px-4 py-3 text-sm ${sucesso ? 'border-green-200 bg-green-50 text-green-800' : 'border-red-200 bg-red-50 text-red-800'}`}>{sucesso ? <CheckCircle2 aria-hidden className="mt-0.5 h-4 w-4 shrink-0" /> : <XCircle aria-hidden className="mt-0.5 h-4 w-4 shrink-0" />}<span>{texto}</span></div>
}

export function Cabecalho({ titulo, descricao, acao }: { titulo: string; descricao?: string; acao?: ReactNode }) {
  return <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end"><div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">{titulo}</h1>{descricao && <p className="mt-1 text-sm text-slate-600">{descricao}</p>}</div>{acao}</div>
}

export function SkeletonLinhas({ linhas = 4, colunas = 5 }: { linhas?: number; colunas?: number }) {
  return <div className="divide-y divide-slate-100" aria-busy="true" aria-label="Carregando">
    {Array.from({ length: linhas }, (_, i) => <div key={i} className="flex items-center gap-4 px-5 py-4">
      {Array.from({ length: colunas }, (_, j) => <div key={j} className={`h-4 animate-pulse rounded bg-slate-200 ${j === 0 ? 'w-1/4' : 'flex-1'}`} />)}
    </div>)}
  </div>
}

export function SkeletonBloco({ className = 'h-24' }: { className?: string }) {
  return <div aria-hidden className={`animate-pulse rounded-lg bg-slate-200 ${className}`} />
}

export function Vazio({ titulo, texto, acao, icone: Icone = Inbox }: { titulo: string; texto?: string; acao?: ReactNode; icone?: LucideIcon }) {
  return <div className="flex flex-col items-center px-6 py-12 text-center">
    <span className="flex h-12 w-12 items-center justify-center rounded-full bg-slate-100 text-slate-500"><Icone aria-hidden className="h-6 w-6" /></span>
    <p className="mt-4 font-semibold text-slate-900">{titulo}</p>
    {texto && <p className="mt-1 max-w-md text-sm text-slate-600">{texto}</p>}
    {acao && <div className="mt-5">{acao}</div>}
  </div>
}

/* ---------- Toasts ---------- */

type Toast = { id: number; texto: string; tipo: 'sucesso' | 'erro' }
const ToastContexto = createContext<(texto: string, tipo?: Toast['tipo']) => void>(() => undefined)
export const useToast = () => useContext(ToastContexto)

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<Toast[]>([])
  const proximo = useRef(1)
  const fechar = useCallback((id: number) => setToasts(t => t.filter(x => x.id !== id)), [])
  const mostrar = useCallback((texto: string, tipo: Toast['tipo'] = 'sucesso') => {
    const id = proximo.current++
    setToasts(t => [...t.slice(-2), { id, texto, tipo }])
    window.setTimeout(() => fechar(id), tipo === 'erro' ? 6000 : 3500)
  }, [fechar])
  return <ToastContexto.Provider value={mostrar}>
    {children}
    <div aria-live="polite" className="pointer-events-none fixed right-4 top-20 z-[60] flex w-[min(24rem,calc(100vw-2rem))] flex-col gap-2">
      {toasts.map(t => <div key={t.id} role={t.tipo === 'erro' ? 'alert' : 'status'} className={`pointer-events-auto flex items-start gap-3 rounded-md border bg-white px-4 py-3 text-sm shadow-lg ${t.tipo === 'erro' ? 'border-red-300' : 'border-green-300'}`}>
        {t.tipo === 'erro' ? <XCircle aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-red-600" /> : <CheckCircle2 aria-hidden className="mt-0.5 h-5 w-5 shrink-0 text-green-600" />}
        <span className="flex-1 text-slate-800">{t.texto}</span>
        <button type="button" aria-label="Fechar aviso" onClick={() => fechar(t.id)} className="text-slate-400 hover:text-slate-700"><X aria-hidden className="h-4 w-4" /></button>
      </div>)}
    </div>
  </ToastContexto.Provider>
}

/** Mantém o erro visível na tela e dispara um toast quando a mensagem muda. */
export function Avisos({ erro, sucesso }: { erro: string; sucesso: string }) {
  const toast = useToast()
  useEffect(() => { if (sucesso) toast(sucesso, 'sucesso') }, [sucesso, toast])
  useEffect(() => { if (erro) toast(erro, 'erro') }, [erro, toast])
  return <Mensagem texto={erro} />
}
