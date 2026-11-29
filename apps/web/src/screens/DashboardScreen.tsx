import { useEffect, useState, type ReactNode } from 'react'
import { AlertTriangle, ArrowRight, CalendarRange, CheckCircle2, Clock, PackageCheck, Truck, Wallet, Receipt, RefreshCw, type LucideIcon } from 'lucide-react'
import { obterDashboard, type Dashboard } from '../services/api'
import { Cabecalho, data, dinheiro, input, label, panel, primary, secondary, SkeletonBloco, Vazio, Avisos } from './ui'

const hoje = new Date().toISOString().slice(0, 10)
const inicioPadrao = new Date(Date.now() - 29 * 86400000).toISOString().slice(0, 10)
const numero = (x: number, casas = 1) => x.toLocaleString('pt-BR', { maximumFractionDigits: casas })

export function DashboardScreen({ token, abrirAtrasados }: { token: string; abrirAtrasados: () => void }) {
  const [dados, setDados] = useState<Dashboard | null>(null)
  const [de, setDe] = useState(inicioPadrao)
  const [ate, setAte] = useState(hoje)
  const [carregando, setCarregando] = useState(false)
  const [erro, setErro] = useState('')

  async function carregar() {
    setCarregando(true); setErro('')
    try { setDados(await obterDashboard(token, de, ate)) }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível carregar os indicadores.') }
    finally { setCarregando(false) }
  }
  useEffect(() => { void carregar() }, [token])

  return <section className="mx-auto max-w-7xl">
    <Cabecalho titulo="Painel" descricao="Indicadores calculados a partir dos fretes da sua empresa." />
    <Avisos erro={erro} sucesso="" />
    <form className={`${panel} oculto-apresentacao mt-6 flex flex-wrap items-end gap-4 p-4`} onSubmit={e => { e.preventDefault(); void carregar() }}>
      <div><label className={label} htmlFor="painel-de">De</label><input className={input} id="painel-de" type="date" required value={de} onChange={e => setDe(e.target.value)} /></div>
      <div><label className={label} htmlFor="painel-ate">Até</label><input className={input} id="painel-ate" type="date" required value={ate} onChange={e => setAte(e.target.value)} /></div>
      <button className={primary} disabled={carregando}><RefreshCw aria-hidden className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />{carregando ? 'Atualizando…' : 'Atualizar indicadores'}</button>
    </form>

    {carregando && !dados ? <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4" aria-busy="true" aria-label="Carregando indicadores">{Array.from({ length: 8 }, (_, i) => <SkeletonBloco key={i} className="h-28" />)}</div>
      : !dados ? (erro && <div className={`${panel} mt-6`}><Vazio icone={AlertTriangle} titulo="Os indicadores não puderam ser carregados" texto="Nenhum número é exibido enquanto o servidor não responder. Confira a conexão e tente novamente." acao={<button className={secondary} onClick={() => void carregar()}><RefreshCw aria-hidden className="h-4 w-4" />Tentar novamente</button>} /></div>)
        : <div data-etapa="RF06">
          {dados.fretesAtrasados > 0 && <div role="alert" className="mt-6 flex flex-wrap items-center justify-between gap-3 rounded-lg border border-red-300 bg-red-50 px-5 py-4">
            <p className="flex items-center gap-3 text-red-800"><AlertTriangle aria-hidden className="h-6 w-6 shrink-0" /><span><strong className="text-lg">{dados.fretesAtrasados} {dados.fretesAtrasados === 1 ? 'frete atrasado' : 'fretes atrasados'}</strong><span className="block text-sm">Passaram do prazo previsto e ainda não foram entregues.</span></span></p>
            <button type="button" onClick={abrirAtrasados} className="inline-flex items-center gap-2 rounded-md bg-red-700 px-4 py-2.5 text-sm font-semibold text-white hover:bg-red-800">Ver fretes atrasados<ArrowRight aria-hidden className="h-4 w-4" /></button>
          </div>}
          <dl className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Indicador icone={Truck} titulo="Fretes ativos" valor={String(dados.fretesAtivos)} />
            <Indicador icone={PackageCheck} titulo="Entregues no período" valor={String(dados.entreguesNoPeriodo)} />
            <Indicador icone={CheckCircle2} titulo="Entregues no prazo" valor={`${numero(dados.percentualNoPrazo)}%`} cor="verde" />
            <Indicador icone={AlertTriangle} titulo="Fretes atrasados" valor={String(dados.fretesAtrasados)} cor={dados.fretesAtrasados > 0 ? 'vermelho' : undefined}
              extra={dados.fretesAtrasados > 0 ? <button type="button" onClick={abrirAtrasados} className="mt-2 inline-flex items-center gap-1 text-sm font-medium text-red-700 hover:underline">Ver lista<ArrowRight aria-hidden className="h-4 w-4" /></button> : undefined} />
            <Indicador icone={Wallet} titulo="Custo total no período" valor={dinheiro(dados.custoTotal)} />
            <Indicador icone={Receipt} titulo="Custo médio por entrega" valor={dinheiro(dados.custoMedioPorFrete)} />
            <Indicador icone={Clock} titulo="Tempo médio até a entrega" valor={`${numero(dados.tempoMedioEntregaDias)} ${dados.tempoMedioEntregaDias === 1 ? 'dia' : 'dias'}`} />
            <Indicador icone={CalendarRange} titulo="Período consultado" valor={`${data(dados.de)} a ${data(dados.ate)}`} pequeno />
          </dl>

          <div className={`${panel} mt-6`}>
            <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Desempenho por transportadora</h2><p className="text-sm text-slate-600">Entregas concluídas no período selecionado.</p></div>
            {dados.rankingTransportadoras.length === 0 ? <Vazio icone={Truck} titulo="Ainda não há entregas no período" texto="Conclua um frete marcando-o como Entregue para ver a comparação entre transportadoras." />
              : <div className="grid gap-8 p-5 lg:grid-cols-2">
                <Barras titulo="Custo médio por entrega" itens={dados.rankingTransportadoras.map(x => ({ id: x.transportadoraId, rotulo: x.transportadora, valor: x.custoMedio, texto: dinheiro(x.custoMedio), detalhe: `${x.quantidade} ${x.quantidade === 1 ? 'entrega' : 'entregas'}` }))} cor="#1e40af" />
                <Barras titulo="Entregas no prazo" itens={dados.rankingTransportadoras.map(x => ({ id: x.transportadoraId, rotulo: x.transportadora, valor: x.percentualNoPrazo, texto: `${numero(x.percentualNoPrazo)}%` }))} maximo={100} cor="#15803d" />
              </div>}
          </div>
        </div>}
  </section>
}

function Indicador({ icone: Icone, titulo, valor, ajuda, cor, extra, pequeno }: { icone: LucideIcon; titulo: string; valor: string; ajuda?: string; cor?: 'verde' | 'vermelho'; extra?: ReactNode; pequeno?: boolean }) {
  const destaque = cor === 'vermelho' ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-white'
  const corIcone = cor === 'vermelho' ? 'bg-red-100 text-red-700' : cor === 'verde' ? 'bg-green-100 text-green-700' : 'bg-blue-50 text-blue-800'
  return <div className={`rounded-lg border p-5 shadow-sm ${destaque}`}>
    <div className="flex items-start justify-between gap-3">
      <dt className="text-sm font-medium text-slate-600">{titulo}</dt>
      <span className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-md ${corIcone}`}><Icone aria-hidden className="h-5 w-5" /></span>
    </div>
    <dd className={`tabular mt-1 font-semibold text-slate-900 ${pequeno ? 'text-base' : 'text-2xl'} ${cor === 'vermelho' ? 'text-red-700' : ''}`}>{valor}</dd>
    {ajuda && <dd className="oculto-apresentacao mt-1 text-xs text-slate-500">{ajuda}</dd>}
    {extra && <dd>{extra}</dd>}
  </div>
}

type ItemBarra = { id: string; rotulo: string; valor: number; texto: string; detalhe?: string }
function Barras({ titulo, itens, maximo, cor }: { titulo: string; itens: ItemBarra[]; maximo?: number; cor: string }) {
  const teto = maximo ?? Math.max(...itens.map(x => x.valor), 1)
  return <figure>
    <figcaption className="mb-3 text-sm font-semibold text-slate-700">{titulo}</figcaption>
    <ul className="space-y-3">
      {itens.map(x => {
        const pct = Math.max(0, Math.min(100, (x.valor / teto) * 100))
        return <li key={x.id}>
          <div className="mb-1 flex items-baseline justify-between gap-3 text-sm"><span className="truncate font-medium text-slate-800">{x.rotulo}{x.detalhe && <span className="ml-2 font-normal text-slate-500">· {x.detalhe}</span>}</span><span className="tabular shrink-0 font-semibold text-slate-900">{x.texto}</span></div>
          <svg role="img" aria-label={`${x.rotulo}: ${x.texto}`} width="100%" height="14" className="block">
            <rect x="0" y="0" width="100%" height="14" rx="3" fill="#f1f5f9" />
            {pct > 0 && <rect x="0" y="0" width={`${pct}%`} height="14" rx="3" fill={cor} />}
          </svg>
        </li>
      })}
    </ul>
  </figure>
}
