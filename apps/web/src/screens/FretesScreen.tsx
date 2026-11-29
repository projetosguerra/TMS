import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from 'react'
import { AlertTriangle, ArrowLeft, ArrowRight, Calculator, Check, CheckCircle2, Clock, FileText, Info, Package, PiggyBank, Plus, Search, Trash2, Zap } from 'lucide-react'
import {
  alterarStatusFrete, atualizarFrete, criarDocumentoFiscal, criarFrete, listarFretes,
  listarTransportadoras, obterFrete, registrarProposta, removerProposta, selecionarProposta,
  simularCotacao, type DadosFrete, type DocumentoFiscal, type FreteDetalhe, type FreteEntrada,
  type FreteListaItem, type Proposta, type Transportadora,
} from '../services/api'
import {
  AtrasadoBadge, Avisos, Badge, Cabecalho, chaveEmBlocos, data, dataHora, dinheiro, input, label, link, panel,
  primary, secondary, SkeletonBloco, SkeletonLinhas, StatusBadge, statusLabels, td, th, Vazio,
} from './ui'

const freteVazio: FreteEntrada = {
  origemCep: '', origemCidade: '', origemUf: 'SP', destinoCep: '', destinoCidade: '', destinoUf: '',
  destinatarioNome: '', pesoKg: 0, volumeM3: 0, valorMercadoria: null, observacao: null,
}
const somenteDigitos = (valor: string) => valor.replace(/\D/g, '').slice(0, 8)
const etapasFluxo = ['ABERTO', 'EM_COTACAO', 'CONTRATADO', 'COLETADO', 'EM_TRANSITO', 'ENTREGUE']
const tiposDocumento: Record<string, string> = { NFE: 'NF-e', CTE: 'CT-e', OUTRO: 'Outro' }

export function FretesScreen({ token, somenteAtrasadosInicial = false }: { token: string; somenteAtrasadosInicial?: boolean }) {
  const [itens, setItens] = useState<FreteListaItem[]>([])
  const [parceiros, setParceiros] = useState<Transportadora[]>([])
  const [pagina, setPagina] = useState(1)
  const [total, setTotal] = useState(0)
  const [busca, setBusca] = useState('')
  const [statusFiltro, setStatusFiltro] = useState('')
  const [somenteAtrasados, setSomenteAtrasados] = useState(somenteAtrasadosInicial)
  const [carregando, setCarregando] = useState(false)
  const [idAberto, setIdAberto] = useState<string | null>(null)
  const [atrasadoAberto, setAtrasadoAberto] = useState(false)
  const [detalhe, setDetalhe] = useState<FreteDetalhe | null>(null)
  const [carregandoDetalhe, setCarregandoDetalhe] = useState(false)
  const [formAberto, setFormAberto] = useState(false)
  const [idEdicao, setIdEdicao] = useState<string | null>(null)
  const [formulario, setFormulario] = useState<FreteEntrada>(freteVazio)
  const [propostaParceiro, setPropostaParceiro] = useState('')
  const [propostaValor, setPropostaValor] = useState(0)
  const [propostaPrazo, setPropostaPrazo] = useState(1)
  const [propostaObservacao, setPropostaObservacao] = useState('')
  const [docTipo, setDocTipo] = useState<'NFE' | 'CTE' | 'OUTRO'>('NFE')
  const [docNumero, setDocNumero] = useState('')
  const [docChave, setDocChave] = useState('')
  const [docValor, setDocValor] = useState('')
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')
  const [salvando, setSalvando] = useState(false)

  async function carregarLista(alvoPagina = pagina, filtros = { status: statusFiltro, atrasados: somenteAtrasados }) {
    setCarregando(true)
    try {
      const resultado = await listarFretes(token, { status: filtros.status, busca, atrasados: filtros.atrasados, pagina: alvoPagina, tamanho: 20 })
      setItens(resultado.itens); setTotal(resultado.total); setPagina(resultado.pagina); setErro('')
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível carregar os fretes.') }
    finally { setCarregando(false) }
  }
  async function carregarDetalhe(id = idAberto) {
    if (!id) return
    setCarregandoDetalhe(true)
    try { setDetalhe(await obterFrete(token, id)); setErro('') }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível abrir o frete.') }
    finally { setCarregandoDetalhe(false) }
  }
  useEffect(() => { void carregarLista(1); listarTransportadoras(token).then(x => { const ativos = x.filter(p => p.ativo); setParceiros(ativos); setPropostaParceiro(ativos[0]?.id ?? '') }).catch(() => undefined) }, [token])
  useEffect(() => { if (idAberto) void carregarDetalhe(idAberto) }, [idAberto, token])
  // O sinal de atraso é calculado pela API e chega na listagem; o detalhe reaproveita esse valor.
  useEffect(() => { const item = itens.find(x => x.id === idAberto); if (item) setAtrasadoAberto(item.atrasado) }, [itens, idAberto])

  function filtrarStatus(status: string) { setStatusFiltro(status); void carregarLista(1, { status, atrasados: somenteAtrasados }) }
  function alternarAtrasados() { const novo = !somenteAtrasados; setSomenteAtrasados(novo); void carregarLista(1, { status: statusFiltro, atrasados: novo }) }
  function abrir(item: FreteListaItem) { setAtrasadoAberto(item.atrasado); setIdAberto(item.id) }

  function novo() { setIdEdicao(null); setFormulario(freteVazio); setFormAberto(true); setErro(''); setSucesso('') }
  function editar(item: FreteDetalhe) { setIdEdicao(item.id); setFormulario({ ...item.dados }); setFormAberto(true); setErro(''); setSucesso('') }
  async function salvarFrete(e: FormEvent) {
    e.preventDefault(); setSalvando(true); setErro(''); setSucesso('')
    const entrada = { ...formulario, origemCep: somenteDigitos(formulario.origemCep), destinoCep: somenteDigitos(formulario.destinoCep), origemUf: formulario.origemUf.toUpperCase(), destinoUf: formulario.destinoUf.toUpperCase(), valorMercadoria: formulario.valorMercadoria || null, observacao: formulario.observacao?.trim() || null }
    try {
      const salvo = idEdicao ? await atualizarFrete(token, idEdicao, entrada) : await criarFrete(token, entrada)
      setFormAberto(false); setSucesso(idEdicao ? 'Frete atualizado.' : `Frete ${salvo.codigo} criado.`); setIdAberto(salvo.id); await carregarLista()
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar o frete.') }
    finally { setSalvando(false) }
  }
  async function agir(acao: () => Promise<unknown>, mensagem: string) {
    if (!detalhe) return
    setErro(''); setSucesso('')
    try { await acao(); setSucesso(mensagem); await carregarDetalhe(detalhe.id); await carregarLista() }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível concluir a ação.') }
  }
  async function cancelarFrete() {
    if (!detalhe) return
    const motivo = window.prompt('Informe o motivo do cancelamento:')
    if (!motivo?.trim()) return
    await agir(() => alterarStatusFrete(token, detalhe.id, 'CANCELADO', motivo.trim()), 'Frete cancelado.')
  }
  async function adicionarProposta(e: FormEvent) {
    e.preventDefault()
    if (!detalhe) return
    await agir(() => registrarProposta(token, detalhe.id, { transportadoraId: propostaParceiro, valor: propostaValor, prazoDias: propostaPrazo, observacao: propostaObservacao.trim() || undefined }), 'Proposta registrada.')
    setPropostaValor(0); setPropostaPrazo(1); setPropostaObservacao('')
  }
  async function adicionarDocumento(e: FormEvent) {
    e.preventDefault()
    if (!detalhe) return
    const entrada: { tipo: string; numero: string; chaveAcesso?: string; valor?: number } = { tipo: docTipo, numero: docNumero.trim() }
    if (docTipo === 'NFE') entrada.chaveAcesso = docChave.replace(/\D/g, '')
    if (docValor) entrada.valor = Number(docValor)
    await agir(() => criarDocumentoFiscal(token, detalhe.id, entrada), 'Documento fiscal registrado.')
    setDocNumero(''); setDocChave(''); setDocValor('')
  }
  const maisBarata = useMemo(() => detalhe?.propostas.length ? [...detalhe.propostas].sort((a, b) => a.valor - b.valor)[0].id : '', [detalhe])
  const maisRapida = useMemo(() => detalhe?.propostas.length ? [...detalhe.propostas].sort((a, b) => a.prazoDias - b.prazoDias)[0].id : '', [detalhe])
  const podeCotacao = detalhe?.status === 'ABERTO' || detalhe?.status === 'EM_COTACAO'
  const podeEscolher = detalhe?.status === 'EM_COTACAO' || detalhe?.status === 'CONTRATADO'
  const acoesStatus = detalhe?.status === 'CONTRATADO' ? ['COLETADO'] : detalhe?.status === 'COLETADO' ? ['EM_TRANSITO', 'ENTREGUE'] : detalhe?.status === 'EM_TRANSITO' ? ['ENTREGUE'] : []
  const totalPaginas = Math.max(1, Math.ceil(total / 20))

  if (idAberto) return <section className="mx-auto max-w-7xl">
    <div className="mb-5"><button className={`${link} inline-flex items-center gap-1.5 text-sm`} onClick={() => { setIdAberto(null); setDetalhe(null); setFormAberto(false); void carregarLista() }}><ArrowLeft aria-hidden className="h-4 w-4" />Voltar aos fretes</button></div>
    <Avisos erro={erro} sucesso={sucesso} />
    {!detalhe ? (carregandoDetalhe ? <div className="space-y-4" aria-busy="true" aria-label="Carregando frete"><SkeletonBloco className="h-16" /><SkeletonBloco className="h-48" /><SkeletonBloco className="h-40" /></div> : null) : <>
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-start">
        <div>
          <div className="flex flex-wrap items-center gap-2"><h1 className="text-2xl font-semibold tracking-tight">{detalhe.codigo}</h1><StatusBadge status={detalhe.status} />{atrasadoAberto && <AtrasadoBadge />}</div>
          <p className="mt-1 flex flex-wrap items-center gap-x-2 text-sm text-slate-600"><span className="font-medium text-slate-800">{detalhe.dados.origemCidade}/{detalhe.dados.origemUf}</span><ArrowRight aria-label="para" className="h-4 w-4 text-slate-400" /><span className="font-medium text-slate-800">{detalhe.dados.destinoCidade}/{detalhe.dados.destinoUf}</span><span>· {detalhe.dados.destinatarioNome}</span></p>
        </div>
        {podeCotacao && <button className={secondary} onClick={() => editar(detalhe)}>Editar dados</button>}
      </div>
      <dl className="mt-5 grid grid-cols-2 gap-px overflow-hidden rounded-lg border border-slate-200 bg-slate-200 text-sm md:grid-cols-5">
        {[['Peso', `${detalhe.dados.pesoKg.toLocaleString('pt-BR')} kg`], ['Volume', `${detalhe.dados.volumeM3.toLocaleString('pt-BR')} m³`], ['Valor da mercadoria', dinheiro(detalhe.dados.valorMercadoria)], ['Valor contratado', dinheiro(detalhe.valorContratado)], ['Prazo previsto', data(detalhe.prazoPrevisto)]].map(([k, v]) =>
          <div key={k} className="bg-white px-4 py-3"><dt className="text-xs text-slate-500">{k}</dt><dd className="tabular mt-0.5 font-semibold text-slate-900">{v}</dd></div>)}
      </dl>
      {formAberto && <form onSubmit={salvarFrete} className={`${panel} mt-5 p-5`}><h2 className="text-lg font-semibold">Editar frete</h2><FreteCampos value={formulario} onChange={setFormulario} /><div className="mt-5 flex gap-3"><button disabled={salvando} className={primary}>Salvar</button><button type="button" className={secondary} onClick={() => setFormAberto(false)}>Cancelar</button></div></form>}

      <Cotacoes detalhe={detalhe} maisBarata={maisBarata} maisRapida={maisRapida} podeCotacao={podeCotacao} podeEscolher={podeEscolher}
        aoSimular={() => void agir(() => simularCotacao(token, detalhe.id), 'Cotação por tabela atualizada.')}
        aoEscolher={x => void agir(() => selecionarProposta(token, detalhe.id, x.id), `Proposta de ${x.transportadora} escolhida.`)}
        aoRemover={x => void agir(() => removerProposta(token, detalhe.id, x.id), 'Proposta removida.')}
        formulario={podeCotacao && <form onSubmit={adicionarProposta} className="grid gap-3 rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 sm:grid-cols-2 lg:grid-cols-5">
          <p className="text-sm font-semibold text-slate-800 sm:col-span-2 lg:col-span-5">Registrar proposta recebida (telefone, e-mail, WhatsApp)</p>
          <div className="lg:col-span-2"><label className={label} htmlFor="parceiro-proposta">Transportadora</label><select id="parceiro-proposta" className={input} required value={propostaParceiro} onChange={e => setPropostaParceiro(e.target.value)}><option value="">Selecione</option>{parceiros.map(x => <option key={x.id} value={x.id}>{x.nome}</option>)}</select></div>
          <div><label className={label} htmlFor="valor-proposta">Valor (R$)</label><input id="valor-proposta" className={input} type="number" min="0.01" step="0.01" required value={propostaValor || ''} onChange={e => setPropostaValor(Number(e.target.value))} /></div>
          <div><label className={label} htmlFor="prazo-proposta">Prazo (dias)</label><input id="prazo-proposta" className={input} type="number" min="1" required value={propostaPrazo} onChange={e => setPropostaPrazo(Number(e.target.value))} /></div>
          <div className="flex items-end"><button className={`${secondary} w-full`} disabled={!propostaParceiro}><Plus aria-hidden className="h-4 w-4" />Registrar proposta</button></div>
          <div className="sm:col-span-2 lg:col-span-5"><label className={label} htmlFor="obs-proposta">Observação (opcional)</label><input id="obs-proposta" className={input} maxLength={500} value={propostaObservacao} onChange={e => setPropostaObservacao(e.target.value)} /></div>
        </form>} />

      <div data-etapa="RF04" className={`${panel} mt-5 p-5`}>
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div><h2 className="text-lg font-semibold">Acompanhamento</h2><p className="text-sm text-slate-600">Atualize a etapa conforme o envio avança.</p></div>
          <div className="flex flex-wrap gap-2">{acoesStatus.map(x => <button key={x} className={primary} onClick={() => void agir(() => alterarStatusFrete(token, detalhe.id, x), `Status atualizado: ${statusLabels[x]}.`)}>Marcar como {statusLabels[x]}</button>)}{['ABERTO', 'EM_COTACAO', 'CONTRATADO'].includes(detalhe.status) && <button className={secondary} onClick={() => void cancelarFrete()}>Cancelar frete</button>}</div>
        </div>
        <LinhaDoTempo detalhe={detalhe} atrasado={atrasadoAberto} />
        <h3 className="mt-6 text-sm font-semibold text-slate-700">Histórico</h3>
        <Historico detalhe={detalhe} />
      </div>
      <Documentos detalhe={detalhe} tipo={docTipo} setTipo={setDocTipo} numero={docNumero} setNumero={setDocNumero} chave={docChave} setChave={setDocChave} valor={docValor} setValor={setDocValor} aoAdicionar={adicionarDocumento} />
    </>}
  </section>

  const chips: [string, string][] = [['', 'Todos'], ...Object.entries(statusLabels)]
  return <section className="mx-auto max-w-7xl">
    <Cabecalho titulo="Fretes" descricao="Cadastre envios, compare cotações e acompanhe cada etapa." acao={<button className={primary} onClick={novo}><Plus aria-hidden className="h-4 w-4" />Novo frete</button>} />
    <Avisos erro={erro} sucesso={sucesso} />
    {formAberto && <form onSubmit={salvarFrete} data-etapa="RF03" className={`${panel} mt-6 p-5`}><h2 className="text-lg font-semibold">{idEdicao ? 'Editar frete' : 'Novo frete'}</h2><FreteCampos value={formulario} onChange={setFormulario} /><div className="mt-5 flex gap-3"><button disabled={salvando} className={primary}>{salvando ? 'Salvando…' : 'Salvar frete'}</button><button type="button" className={secondary} onClick={() => setFormAberto(false)}>Cancelar</button></div></form>}
    <div className={`${panel} mt-6 space-y-4 p-4`}>
      <form className="flex flex-wrap gap-2" onSubmit={e => { e.preventDefault(); void carregarLista(1) }} role="search">
        <label className="sr-only" htmlFor="busca-frete">Buscar</label>
        <div className="relative min-w-[16rem] flex-1"><Search aria-hidden className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400" /><input id="busca-frete" className={`${input} mt-0 pl-9`} placeholder="Buscar por código, cidade ou destinatário" value={busca} onChange={e => setBusca(e.target.value)} /></div>
        <button className={secondary}>Buscar</button>
      </form>
      <div className="flex flex-wrap items-center gap-2" role="group" aria-label="Filtrar por status">
        {chips.map(([valor, texto]) => <button key={valor || 'todos'} type="button" aria-pressed={statusFiltro === valor} onClick={() => filtrarStatus(valor)} className={`rounded-full border px-3 py-1.5 text-sm font-medium ${statusFiltro === valor ? 'border-blue-800 bg-blue-800 text-white' : 'border-slate-300 bg-white text-slate-700 hover:bg-slate-50'}`}>{texto}</button>)}
        <span aria-hidden className="mx-1 h-6 w-px bg-slate-200" />
        <button type="button" aria-pressed={somenteAtrasados} onClick={alternarAtrasados} className={`inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-sm font-medium ${somenteAtrasados ? 'border-red-700 bg-red-700 text-white' : 'border-red-300 bg-white text-red-700 hover:bg-red-50'}`}><AlertTriangle aria-hidden className="h-4 w-4" />Somente atrasados</button>
      </div>
    </div>
    <div data-etapa={formAberto ? undefined : 'RF03'} className={`${panel} mt-5 overflow-hidden`}>
      <div className="border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Fretes da empresa <span className="font-normal text-slate-500">({total})</span></h2></div>
      {carregando ? <SkeletonLinhas colunas={6} />
        : itens.length === 0 ? (statusFiltro || somenteAtrasados || busca
          ? <Vazio icone={Search} titulo="Nenhum frete com esses filtros" texto="Mude o status escolhido ou limpe a busca para ver outros fretes." />
          : <Vazio icone={Package} titulo="Cadastre seu primeiro frete" texto="Informe origem, destino e peso. Depois o sistema calcula as cotações pelas tabelas das transportadoras." acao={<button className={primary} onClick={novo}><Plus aria-hidden className="h-4 w-4" />Novo frete</button>} />)
          : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className={th}>Código</th><th className={th}>Rota</th><th className={th}>Destinatário</th><th className={th}>Status</th><th className={`${th} text-right`}>Valor</th><th className={th}>Prazo</th><th className={th}><span className="sr-only">Ação</span></th></tr></thead><tbody className="divide-y divide-slate-200">{itens.map(x => <tr key={x.id} className={`hover:bg-slate-50 ${x.atrasado ? 'bg-red-50/40' : ''}`}>
            <td className={`${td} whitespace-nowrap font-semibold text-slate-900`}>{x.codigo}</td>
            <td className={`${td} whitespace-nowrap`}>{x.origemCidade}/{x.origemUf} <span className="text-slate-400">→</span> {x.destinoCidade}/{x.destinoUf}</td>
            <td className={td}>{x.destinatarioNome}</td>
            <td className={td}><div className="flex flex-wrap gap-1.5"><StatusBadge status={x.status} />{x.atrasado && <AtrasadoBadge />}</div></td>
            <td className={`${td} tabular whitespace-nowrap text-right`}>{dinheiro(x.valorContratado)}</td>
            <td className={`${td} tabular whitespace-nowrap`}>{data(x.prazoPrevisto)}</td>
            <td className={`${td} text-right`}><button className={`${link} inline-flex items-center gap-1`} onClick={() => abrir(x)}>Abrir<ArrowRight aria-hidden className="h-4 w-4" /></button></td>
          </tr>)}</tbody></table></div>}
      <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3 text-sm"><span className="text-slate-600">Página {pagina} de {totalPaginas}</span><div className="flex gap-2"><button className={secondary} disabled={pagina <= 1 || carregando} onClick={() => void carregarLista(pagina - 1)}>Anterior</button><button className={secondary} disabled={pagina >= totalPaginas || carregando} onClick={() => void carregarLista(pagina + 1)}>Próxima</button></div></div>
    </div>
  </section>
}

function Cotacoes({ detalhe, maisBarata, maisRapida, podeCotacao, podeEscolher, aoSimular, aoEscolher, aoRemover, formulario }: {
  detalhe: FreteDetalhe; maisBarata: string; maisRapida: string; podeCotacao: boolean; podeEscolher: boolean
  aoSimular: () => void; aoEscolher: (p: Proposta) => void; aoRemover: (p: Proposta) => void; formulario: ReactNode
}) {
  const propostas = detalhe.propostas
  const maisCara = propostas.length ? Math.max(...propostas.map(x => x.valor)) : 0
  const escolhida = propostas.find(x => x.selecionada)
  const referencia = escolhida ?? propostas.find(x => x.id === maisBarata)
  // Indicador de apresentação: diferença entre propostas exibidas, sem regra de negócio.
  const economia = propostas.length >= 2 && referencia ? maisCara - referencia.valor : 0

  return <div data-etapa="RF03" className={`${panel} mt-6 p-5`}>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Cotações</h2><p className="text-sm text-slate-600">{propostas.length === 0 ? 'Calcule pelas tabelas ou registre uma proposta.' : `${propostas.length} ${propostas.length === 1 ? 'proposta' : 'propostas'} para comparar.`}</p></div>
      {podeCotacao && <button className={primary} onClick={aoSimular}><Calculator aria-hidden className="h-4 w-4" />Calcular pela tabela</button>}
    </div>
    {economia > 0 && <div className="mt-4 flex items-center gap-3 rounded-md border border-green-300 bg-green-50 px-4 py-3 text-green-900">
      <PiggyBank aria-hidden className="h-6 w-6 shrink-0" />
      <p><span className="text-sm">Economia frente à proposta mais cara: </span><strong className="tabular text-lg">{dinheiro(economia)}</strong><span className="block text-xs text-green-800">{escolhida ? `Com a proposta escolhida (${escolhida.transportadora}).` : 'Se escolher a proposta de menor valor.'}</span></p>
    </div>}
    {propostas.length === 0 ? <Vazio icone={Calculator} titulo="Nenhuma proposta ainda" texto={podeCotacao ? 'Clique em "Calcular pela tabela" para gerar cotações automáticas, ou registre abaixo uma proposta recebida.' : 'Este frete não recebeu propostas.'} />
      : <ul className="mt-4 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        {propostas.map(x => <li key={x.id} className={`relative flex flex-col rounded-lg border-2 p-4 ${x.selecionada ? 'border-blue-700 bg-blue-50/60' : 'border-slate-200 bg-white'}`}>
          {x.selecionada && <span className="absolute -top-3 left-4 inline-flex items-center gap-1 rounded-full bg-blue-800 px-2.5 py-0.5 text-xs font-semibold text-white"><Check aria-hidden className="h-3.5 w-3.5" />Proposta escolhida</span>}
          <div className="flex items-start justify-between gap-2"><p className="font-semibold leading-snug text-slate-900">{x.transportadora}</p><Badge cor={x.origem === 'TABELA' ? 'slate' : 'indigo'}>{x.origem === 'TABELA' ? 'Tabela' : 'Manual'}</Badge></div>
          <div className="mt-2 flex flex-wrap gap-1.5">
            {x.id === maisBarata && <Badge cor="green"><PiggyBank aria-hidden className="h-3.5 w-3.5" />Menor valor</Badge>}
            {x.id === maisRapida && <Badge cor="blue"><Zap aria-hidden className="h-3.5 w-3.5" />Mais rápido</Badge>}
          </div>
          <p className="tabular mt-3 text-2xl font-semibold text-slate-900">{dinheiro(x.valor)}</p>
          <p className="flex items-center gap-1.5 text-sm text-slate-600"><Clock aria-hidden className="h-4 w-4" />{x.prazoDias} {x.prazoDias === 1 ? 'dia' : 'dias'} de prazo</p>
          {x.observacao && <p className="mt-2 text-sm text-slate-600">{x.observacao}</p>}
          <div className="mt-auto flex items-center gap-3 pt-4">
            {podeEscolher && !x.selecionada && <button className={`${primary} flex-1`} onClick={() => aoEscolher(x)}><CheckCircle2 aria-hidden className="h-4 w-4" />Escolher</button>}
            {x.selecionada && <span className="flex-1 text-sm font-medium text-blue-800">Transportadora contratada</span>}
            {podeCotacao && <button className="inline-flex items-center gap-1 text-sm font-medium text-red-700 hover:underline" onClick={() => aoRemover(x)}><Trash2 aria-hidden className="h-4 w-4" />Remover</button>}
          </div>
        </li>)}
      </ul>}
    {formulario && <div className="mt-5">{formulario}</div>}
  </div>
}

function LinhaDoTempo({ detalhe, atrasado }: { detalhe: FreteDetalhe; atrasado: boolean }) {
  const cancelado = detalhe.status === 'CANCELADO'
  const visitados = new Set(['ABERTO', ...detalhe.historico.map(h => h.statusNovo)])
  const ultimoAntesDoCancelamento = cancelado ? [...detalhe.historico].reverse().find(h => h.statusNovo === 'CANCELADO')?.statusAnterior ?? 'ABERTO' : null
  const atual = etapasFluxo.indexOf(cancelado ? ultimoAntesDoCancelamento! : detalhe.status)

  return <div className="mt-5">
    {cancelado && <p className="mb-3 inline-flex items-center gap-2 rounded-md bg-red-50 px-3 py-2 text-sm font-medium text-red-700"><AlertTriangle aria-hidden className="h-4 w-4" />Frete cancelado na etapa "{statusLabels[ultimoAntesDoCancelamento!]}".</p>}
    <ol className="flex overflow-x-auto pb-2" aria-label="Etapas do frete">
      {etapasFluxo.map((etapa, i) => {
        const concluida = i < atual && visitados.has(etapa)
        const pulada = i < atual && !visitados.has(etapa)
        const eAtual = i === atual && !cancelado
        const parada = i === atual && cancelado
        const finalizado = eAtual && etapa === 'ENTREGUE'
        const circulo = finalizado ? 'border-green-700 bg-green-700 text-white ring-4 ring-green-100' : eAtual ? (atrasado ? 'border-red-600 bg-red-600 text-white' : 'border-blue-800 bg-blue-800 text-white ring-4 ring-blue-100')
          : concluida ? 'border-blue-800 bg-white text-blue-800' : parada ? 'border-red-400 bg-red-50 text-red-700'
            : 'border-slate-300 bg-white text-slate-400'
        return <li key={etapa} className="relative flex min-w-[6.5rem] flex-1 flex-col items-center text-center" aria-current={eAtual ? 'step' : undefined}>
          {i > 0 && <span aria-hidden className={`absolute right-1/2 top-4 h-0.5 w-full ${i <= atual ? 'bg-blue-800' : 'bg-slate-200'} ${pulada ? 'bg-slate-300' : ''}`} />}
          <span className={`relative z-10 flex h-8 w-8 items-center justify-center rounded-full border-2 text-xs font-semibold ${circulo} ${pulada ? 'border-dashed' : ''}`}>
            {concluida || finalizado ? <Check aria-hidden className="h-4 w-4" /> : eAtual && atrasado ? <AlertTriangle aria-hidden className="h-4 w-4" /> : i + 1}
          </span>
          <span className={`mt-2 text-xs ${eAtual ? 'font-semibold text-slate-900' : concluida ? 'font-medium text-slate-700' : 'text-slate-500'}`}>{statusLabels[etapa]}</span>
          <span className="sr-only">{concluida ? '(concluída)' : eAtual ? '(etapa atual)' : pulada ? '(não utilizada)' : '(próxima)'}</span>
          {eAtual && atrasado && <span className="mt-0.5 text-xs font-semibold text-red-700">Atrasado</span>}
          {pulada && <span className="mt-0.5 text-[11px] text-slate-400">não utilizada</span>}
        </li>
      })}
    </ol>
  </div>
}

function Historico({ detalhe }: { detalhe: FreteDetalhe }) {
  if (detalhe.historico.length === 0) return <p className="mt-2 text-sm text-slate-600">Nenhuma mudança registrada.</p>
  const eventos = [...detalhe.historico].reverse()
  return <ol className="mt-3 space-y-0">
    {eventos.map((x, i) => <li key={`${x.statusNovo}-${x.ocorridoEm}-${i}`} className="relative flex gap-4 pb-5 last:pb-0">
      {i < eventos.length - 1 && <span aria-hidden className="absolute left-[7px] top-5 h-full w-0.5 bg-slate-200" />}
      <span aria-hidden className={`relative mt-1 h-4 w-4 shrink-0 rounded-full border-2 ${i === 0 ? 'border-blue-800 bg-blue-800' : 'border-slate-300 bg-white'}`} />
      <div className="min-w-0 flex-1">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          {x.statusAnterior && <><StatusBadge status={x.statusAnterior} /><ArrowRight aria-label="para" className="h-4 w-4 text-slate-400" /></>}
          <StatusBadge status={x.statusNovo} />
          <time dateTime={x.ocorridoEm} className="tabular text-slate-500">{dataHora(x.ocorridoEm)}</time>
        </div>
        {x.observacao && <p className="mt-1 text-sm text-slate-700">{x.observacao}</p>}
      </div>
    </li>)}
  </ol>
}

function FreteCampos({ value, onChange }: { value: FreteEntrada; onChange: (x: FreteEntrada) => void }) {
  const set = (chave: keyof DadosFrete, valor: string | number | null) => onChange({ ...value, [chave]: valor })
  return <div className="mt-4 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
    <div><label className={label} htmlFor="origem-cep">CEP de origem</label><input className={input} id="origem-cep" inputMode="numeric" maxLength={8} required value={value.origemCep} onChange={e => set('origemCep', somenteDigitos(e.target.value))} /></div>
    <div><label className={label} htmlFor="origem-cidade">Cidade de origem</label><input className={input} id="origem-cidade" required value={value.origemCidade} onChange={e => set('origemCidade', e.target.value)} /></div>
    <div><label className={label} htmlFor="origem-uf">UF de origem</label><input className={input} id="origem-uf" maxLength={2} required value={value.origemUf} onChange={e => set('origemUf', e.target.value.toUpperCase())} /></div>
    <div><label className={label} htmlFor="destino-cep">CEP de destino</label><input className={input} id="destino-cep" inputMode="numeric" maxLength={8} required value={value.destinoCep} onChange={e => set('destinoCep', somenteDigitos(e.target.value))} /></div>
    <div><label className={label} htmlFor="destino-cidade">Cidade de destino</label><input className={input} id="destino-cidade" required value={value.destinoCidade} onChange={e => set('destinoCidade', e.target.value)} /></div>
    <div><label className={label} htmlFor="destino-uf">UF de destino</label><input className={input} id="destino-uf" maxLength={2} required value={value.destinoUf} onChange={e => set('destinoUf', e.target.value.toUpperCase())} /></div>
    <div><label className={label} htmlFor="destinatario">Destinatário</label><input className={input} id="destinatario" required value={value.destinatarioNome} onChange={e => set('destinatarioNome', e.target.value)} /></div>
    <div><label className={label} htmlFor="peso">Peso (kg)</label><input className={input} id="peso" type="number" min="0.01" step="0.01" required value={value.pesoKg || ''} onChange={e => set('pesoKg', Number(e.target.value))} /></div>
    <div><label className={label} htmlFor="volume">Volume (m³)</label><input className={input} id="volume" type="number" min="0" step="0.001" value={value.volumeM3 || ''} onChange={e => set('volumeM3', Number(e.target.value))} /></div>
    <div><label className={label} htmlFor="valor-mercadoria">Valor da mercadoria (R$)</label><input className={input} id="valor-mercadoria" type="number" min="0.01" step="0.01" value={value.valorMercadoria ?? ''} onChange={e => set('valorMercadoria', e.target.value ? Number(e.target.value) : null)} /></div>
    <div className="sm:col-span-2 lg:col-span-3"><label className={label} htmlFor="observacao-frete">Observação</label><textarea className={input} id="observacao-frete" rows={2} maxLength={1000} value={value.observacao ?? ''} onChange={e => set('observacao', e.target.value)} /></div>
  </div>
}

function Documentos({ detalhe, tipo, setTipo, numero, setNumero, chave, setChave, valor, setValor, aoAdicionar }: {
  detalhe: FreteDetalhe; tipo: 'NFE' | 'CTE' | 'OUTRO'; setTipo: (x: 'NFE' | 'CTE' | 'OUTRO') => void
  numero: string; setNumero: (x: string) => void; chave: string; setChave: (x: string) => void
  valor: string; setValor: (x: string) => void; aoAdicionar: (e: FormEvent) => void
}) {
  return <div data-etapa="RF05" className={`${panel} mt-5 p-5`}>
    <div className="flex flex-wrap items-start justify-between gap-3">
      <div><h2 className="text-lg font-semibold">Documentos fiscais</h2><p className="text-sm text-slate-600">Ligue a nota fiscal ou o CT-e a este frete.</p></div>
      <span className="inline-flex items-center gap-1.5 rounded-md border border-slate-300 bg-slate-50 px-2.5 py-1 text-xs font-medium text-slate-600"><Info aria-hidden className="h-3.5 w-3.5" />Somente metadados — o arquivo não é enviado</span>
    </div>
    <form onSubmit={aoAdicionar} className="mt-4 grid gap-3 border-t border-slate-200 pt-4 sm:grid-cols-2 lg:grid-cols-4"><div><label className={label} htmlFor="tipo-doc">Tipo</label><select className={input} id="tipo-doc" value={tipo} onChange={e => setTipo(e.target.value as 'NFE' | 'CTE' | 'OUTRO')}><option value="NFE">NF-e</option><option value="CTE">CT-e</option><option value="OUTRO">Outro</option></select></div><div><label className={label} htmlFor="numero-doc">Número</label><input className={input} id="numero-doc" required maxLength={60} value={numero} onChange={e => setNumero(e.target.value)} /></div>{tipo === 'NFE' && <div className="lg:col-span-2"><label className={label} htmlFor="chave-doc">Chave de acesso (44 números) <span className="tabular font-normal text-slate-500">· {chave.length}/44</span></label><input className={`${input} font-mono tracking-wide`} id="chave-doc" inputMode="numeric" minLength={44} maxLength={44} pattern="[0-9]{44}" required value={chave} onChange={e => setChave(e.target.value.replace(/\D/g, '').slice(0, 44))} /></div>}<div><label className={label} htmlFor="valor-doc">Valor (opcional)</label><input className={input} id="valor-doc" type="number" min="0.01" step="0.01" value={valor} onChange={e => setValor(e.target.value)} /></div><div className="flex items-end"><button className={primary}><FileText aria-hidden className="h-4 w-4" />Registrar documento</button></div></form>
    {detalhe.documentos.length === 0 ? <p className="mt-5 text-sm text-slate-600">Nenhum documento registrado.</p>
      : <div className="mt-5 overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50"><tr><th className={th}>Tipo</th><th className={th}>Número</th><th className={th}>Chave de acesso</th><th className={`${th} text-right`}>Valor</th><th className={th}>Registrado em</th></tr></thead><tbody className="divide-y divide-slate-200">{detalhe.documentos.map((x: DocumentoFiscal) => <tr key={x.id}>
        <td className={td}><Badge cor="blue">{tiposDocumento[x.tipo] ?? x.tipo}</Badge></td>
        <td className={`${td} font-medium`}>{x.numero}</td>
        <td className={`${td} whitespace-nowrap font-mono text-xs tracking-wide text-slate-700`}>{chaveEmBlocos(x.chaveAcesso)}</td>
        <td className={`${td} tabular text-right`}>{dinheiro(x.valor)}</td>
        <td className={`${td} tabular whitespace-nowrap`}>{data(x.criadoEm)}</td>
      </tr>)}</tbody></table></div>}
  </div>
}
