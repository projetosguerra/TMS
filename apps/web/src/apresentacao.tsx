import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import { ArrowLeft, ArrowRight, CheckCircle2, ChevronDown, ChevronUp, Loader2, MonitorPlay, RefreshCw, WifiOff, X } from 'lucide-react'
import { verificarSaude } from './services/api'

export type Secao = 'dashboard' | 'fretes' | 'transportadoras' | 'tabelas'
type Destino = Secao | 'login'

export type Etapa = { id: string; titulo: string; demonstrar: string; problema: string; destino: Destino }

/** Roteiro da banca. Textos em linguagem simples, sem jargão técnico. */
export const etapas: Etapa[] = [
  {
    id: 'RF01', titulo: 'Entrar no sistema', destino: 'login',
    demonstrar: 'Mostre a tela de entrada e entre com o e-mail e a senha da empresa. Cada empresa vê somente os próprios fretes e cadastros.',
    problema: 'Resolve: informações de frete ficam protegidas e separadas por empresa.',
  },
  {
    id: 'RF02', titulo: 'Transportadoras e tabelas de frete', destino: 'transportadoras',
    demonstrar: 'Mostre as transportadoras e os motoristas autônomos cadastrados. Depois abra as tabelas de frete de uma delas: valor mínimo, valor por quilo e prazo de cada rota.',
    problema: 'Resolve: os preços deixam de ficar espalhados em planilhas, papéis e mensagens.',
  },
  {
    id: 'RF03', titulo: 'Novo frete e cotação', destino: 'fretes',
    demonstrar: 'Cadastre um frete, clique em "Calcular pela tabela" e registre uma proposta recebida por telefone. Compare valor e prazo lado a lado e escolha a melhor.',
    problema: 'Resolve: a escolha da transportadora passa a ser feita com números, não por costume.',
  },
  {
    id: 'RF04', titulo: 'Acompanhamento até a entrega', destino: 'fretes',
    demonstrar: 'No frete contratado, marque "Coletado" e depois "Entregue". A linha do tempo e o histórico guardam cada mudança com data e hora. Fretes fora do prazo aparecem como atrasados.',
    problema: 'Resolve: saber onde está cada envio sem precisar ligar para a transportadora.',
  },
  {
    id: 'RF05', titulo: 'Documento fiscal', destino: 'fretes',
    demonstrar: 'No mesmo frete, registre a NF-e com número e chave de acesso. Os dados da nota ficam ligados ao frete. Nesta versão o arquivo da nota não é enviado.',
    problema: 'Resolve: encontrar rapidamente a nota fiscal de cada envio.',
  },
  {
    id: 'RF06', titulo: 'Painel de indicadores', destino: 'dashboard',
    demonstrar: 'Mostre os números do período: fretes ativos, entregas no prazo, custo médio e atrasados. O gráfico compara as transportadoras por custo e pontualidade.',
    problema: 'Resolve: decidir com dados com quais transportadoras continuar trabalhando.',
  },
]

/* ---------- localStorage seguro ---------- */
const CHAVE_ATIVO = 'tms.apresentacao.ativo'
const CHAVE_ETAPA = 'tms.apresentacao.etapa'
function ler(chave: string) { try { return window.localStorage.getItem(chave) } catch { return null } }
function gravar(chave: string, valor: string) { try { window.localStorage.setItem(chave, valor) } catch { /* armazenamento indisponível */ } }

function estadoInicial(): boolean {
  try {
    const parametro = new URLSearchParams(window.location.search).get('apresentacao')
    if (parametro === '1') { gravar(CHAVE_ATIVO, '1'); return true }
    if (parametro === '0') { gravar(CHAVE_ATIVO, '0'); return false }
  } catch { /* URL inválida: segue para o valor salvo */ }
  return ler(CHAVE_ATIVO) === '1'
}

type Contexto = {
  ativo: boolean; alternar: () => void; sair: () => void
  etapa: number; irParaEtapa: (i: number) => void
}
const ApresentacaoContexto = createContext<Contexto>({ ativo: false, alternar: () => undefined, sair: () => undefined, etapa: 0, irParaEtapa: () => undefined })
export const useApresentacao = () => useContext(ApresentacaoContexto)

const digitando = (alvo: EventTarget | null) =>
  alvo instanceof HTMLElement && (alvo.isContentEditable || ['INPUT', 'TEXTAREA', 'SELECT'].includes(alvo.tagName))

export function ApresentacaoProvider({ children }: { children: ReactNode }) {
  const [ativo, setAtivo] = useState(estadoInicial)
  const [etapa, setEtapa] = useState(() => {
    const salvo = Number(ler(CHAVE_ETAPA))
    return Number.isInteger(salvo) && salvo >= 0 && salvo < etapas.length ? salvo : 0
  })

  const alternar = useCallback(() => setAtivo(a => !a), [])
  const sair = useCallback(() => setAtivo(false), [])
  const irParaEtapa = useCallback((i: number) => setEtapa(Math.max(0, Math.min(etapas.length - 1, i))), [])

  useEffect(() => {
    gravar(CHAVE_ATIVO, ativo ? '1' : '0')
    const raiz = document.documentElement
    raiz.classList.toggle('modo-apresentacao', ativo)
    if (ativo) raiz.dataset.etapaAtiva = etapas[etapa].id
    else delete raiz.dataset.etapaAtiva
  }, [ativo, etapa])
  useEffect(() => { gravar(CHAVE_ETAPA, String(etapa)) }, [etapa])

  useEffect(() => {
    function teclar(e: KeyboardEvent) {
      if (e.ctrlKey || e.metaKey || e.altKey || digitando(e.target)) return
      if (e.key === 'p' || e.key === 'P') { e.preventDefault(); setAtivo(a => !a); return }
      if (!ativo) return
      if (e.key === 'Escape') setAtivo(false)
      else if (e.key === 'ArrowRight') setEtapa(x => Math.min(etapas.length - 1, x + 1))
      else if (e.key === 'ArrowLeft') setEtapa(x => Math.max(0, x - 1))
    }
    window.addEventListener('keydown', teclar)
    return () => window.removeEventListener('keydown', teclar)
  }, [ativo])

  return <ApresentacaoContexto.Provider value={{ ativo, alternar, sair, etapa, irParaEtapa }}>{children}</ApresentacaoContexto.Provider>
}

/* ---------- Saúde do servidor ---------- */
export type Saude = 'verificando' | 'pronto' | 'indisponivel'
const INTERVALO_MS = 5000
const LIMITE_MS = 90000
const TEMPO_POR_TENTATIVA_MS = 20000

/** Chama GET /api/health a cada 5 s até responder ou até 90 s. Só leitura. */
export function useSaudeServidor(habilitado: boolean) {
  const [saude, setSaude] = useState<Saude>('verificando')
  const [rodada, setRodada] = useState(0)

  useEffect(() => {
    if (!habilitado) return
    let cancelado = false
    let espera: number | undefined
    let controle: AbortController | undefined
    const inicio = Date.now()
    setSaude('verificando')

    async function tentar() {
      controle = new AbortController()
      const limite = window.setTimeout(() => controle?.abort(), TEMPO_POR_TENTATIVA_MS)
      let ok = false
      try { ok = await verificarSaude(controle.signal) } catch { ok = false }
      finally { window.clearTimeout(limite) }
      if (cancelado) return
      if (ok) { setSaude('pronto'); return }
      if (Date.now() - inicio >= LIMITE_MS) { setSaude('indisponivel'); return }
      espera = window.setTimeout(() => void tentar(), INTERVALO_MS)
    }
    void tentar()
    return () => { cancelado = true; window.clearTimeout(espera); controle?.abort() }
  }, [habilitado, rodada])

  const tentarDeNovo = useCallback(() => setRodada(r => r + 1), [])
  return { saude, tentarDeNovo }
}

export function IndicadorServidor({ saude, tentarDeNovo }: { saude: Saude; tentarDeNovo: () => void }) {
  if (saude === 'pronto') return <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-green-50 px-3 py-1 text-xs font-medium text-green-800 ring-1 ring-inset ring-green-300"><CheckCircle2 aria-hidden className="h-4 w-4" />Servidor pronto</span>
  if (saude === 'indisponivel') return <span role="alert" className="inline-flex items-center gap-1.5 rounded-full bg-red-50 px-3 py-1 text-xs font-medium text-red-700 ring-1 ring-inset ring-red-300"><WifiOff aria-hidden className="h-4 w-4" />Servidor não respondeu<button type="button" onClick={tentarDeNovo} className="ml-1 inline-flex items-center gap-1 underline"><RefreshCw aria-hidden className="h-3.5 w-3.5" />Tentar de novo</button></span>
  return <span role="status" className="inline-flex items-center gap-1.5 rounded-full bg-amber-50 px-3 py-1 text-xs font-medium text-amber-800 ring-1 ring-inset ring-amber-300"><Loader2 aria-hidden className="h-4 w-4 animate-spin" />Conectando ao servidor… (pode levar até 1 minuto)</span>
}

export function BotaoApresentacao({ compacto = false }: { compacto?: boolean }) {
  const { ativo, alternar } = useApresentacao()
  return <button type="button" onClick={alternar} aria-pressed={ativo} title="Atalho: tecla P"
    className={`inline-flex items-center gap-2 rounded-md border px-3 py-2 text-sm font-medium focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-blue-700 ${ativo ? 'border-blue-800 bg-blue-800 text-white hover:bg-blue-900' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>
    <MonitorPlay aria-hidden className="h-4 w-4" /><span className={compacto ? 'sr-only sm:not-sr-only' : ''}>{ativo ? 'Sair da apresentação' : 'Modo apresentação'}</span>
  </button>
}

/* ---------- Painel-guia ---------- */
export function GuiaApresentacao({ logado, irPara }: { logado: boolean; irPara: (destino: Secao) => void }) {
  const { ativo, sair, etapa, irParaEtapa } = useApresentacao()
  const [minimizado, setMinimizado] = useState(false)
  if (!ativo) return null
  const atual = etapas[etapa]

  function irParaTela() {
    if (atual.destino !== 'login') irPara(atual.destino)
    else document.getElementById('email-login')?.focus()
    // Em telas menores o guia cobriria botões da tela; recolhe para a pílula (reabre com um clique).
    if (window.innerWidth < 1700) setMinimizado(true)
    window.setTimeout(() => document.querySelector(`[data-etapa~="${atual.id}"]`)?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 150)
  }
  const bloqueado = atual.destino !== 'login' && !logado
  const jaLogado = atual.destino === 'login' && logado

  if (minimizado) return <button type="button" onClick={() => setMinimizado(false)} className="fixed bottom-4 right-4 z-50 inline-flex items-center gap-2 rounded-full border border-blue-800 bg-blue-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg hover:bg-blue-950">
    <ChevronUp aria-hidden className="h-4 w-4" />Guia · Etapa {etapa + 1} de {etapas.length}
  </button>

  return <aside aria-label="Guia da apresentação" className="fixed bottom-4 right-4 z-50 w-[min(26rem,calc(100vw-2rem))] rounded-lg border border-slate-300 bg-white shadow-xl">
    <div className="flex items-center justify-between rounded-t-lg bg-blue-950 px-4 py-2.5 text-white">
      <span className="text-xs font-semibold uppercase tracking-wide">Modo apresentação · Etapa {etapa + 1} de {etapas.length}</span>
      <div className="flex items-center gap-1">
        <button type="button" aria-label="Minimizar guia" onClick={() => setMinimizado(true)} className="rounded p-1 hover:bg-blue-900"><ChevronDown aria-hidden className="h-4 w-4" /></button>
        <button type="button" aria-label="Sair do modo apresentação" onClick={sair} className="rounded p-1 hover:bg-blue-900"><X aria-hidden className="h-4 w-4" /></button>
      </div>
    </div>
    <div className="px-4 pb-4 pt-3">
      <ol className="flex gap-1.5" aria-label="Etapas">
        {etapas.map((x, i) => <li key={x.id} className="flex-1"><button type="button" onClick={() => irParaEtapa(i)} aria-label={`Etapa ${i + 1}: ${x.titulo}`} aria-current={i === etapa ? 'step' : undefined} className={`block h-1.5 w-full rounded-full ${i < etapa ? 'bg-blue-800' : i === etapa ? 'bg-blue-500' : 'bg-slate-200'}`} /></li>)}
      </ol>
      <p className="mt-3 text-xs font-semibold text-blue-800">{atual.id}</p>
      <h2 className="text-lg font-semibold leading-snug text-slate-900">{atual.titulo}</h2>
      <p className="mt-2 text-sm leading-relaxed text-slate-700">{atual.demonstrar}</p>
      <p className="mt-2 text-sm font-medium leading-relaxed text-slate-900">{atual.problema}</p>
      {bloqueado && <p className="mt-2 text-xs text-amber-800">Entre no sistema para abrir esta tela.</p>}
      {jaLogado && <p className="mt-2 text-xs text-green-800">Sessão já iniciada. Siga para a próxima etapa.</p>}
      <div className="mt-4 flex items-center justify-between gap-2">
        <button type="button" onClick={() => irParaEtapa(etapa - 1)} disabled={etapa === 0} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40"><ArrowLeft aria-hidden className="h-4 w-4" />Anterior</button>
        {!jaLogado && <button type="button" onClick={irParaTela} disabled={bloqueado} className="rounded-md bg-blue-800 px-3 py-2 text-sm font-semibold text-white hover:bg-blue-900 disabled:opacity-40">Ir para a tela</button>}
        <button type="button" onClick={() => irParaEtapa(etapa + 1)} disabled={etapa === etapas.length - 1} className="inline-flex items-center gap-1 rounded-md border border-slate-300 px-3 py-2 text-sm text-slate-700 hover:bg-slate-50 disabled:opacity-40">Próxima<ArrowRight aria-hidden className="h-4 w-4" /></button>
      </div>
      <p className="mt-3 text-center text-xs text-slate-500">Teclas: ← → mudam a etapa · Esc sai · P liga/desliga · ˅ recolhe o guia</p>
    </div>
  </aside>
}
