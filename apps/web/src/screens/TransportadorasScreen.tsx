import { useEffect, useState, type FormEvent } from 'react'
import { alterarSituacao, atualizarTransportadora, criarTransportadora, listarTransportadoras, type Transportadora, type TransportadoraEntrada } from '../services/api'
import { Plus, RefreshCw, Truck } from 'lucide-react'
import { Avatar, Avisos, Badge, Cabecalho, documentoFormatado, input, label, link, panel, primary, secondary, SkeletonLinhas, td, th, Vazio } from './ui'

const vazio: TransportadoraEntrada = { tipo: 'TRANSPORTADORA', nome: '', documento: '', telefone: '', email: '' }

export function TransportadorasScreen({ token, abrirTabelas }: { token: string; abrirTabelas: (id: string) => void }) {
  const [itens, setItens] = useState<Transportadora[]>([])
  const [formulario, setFormulario] = useState<TransportadoraEntrada>(vazio)
  const [idEdicao, setIdEdicao] = useState<string | null>(null)
  const [aberto, setAberto] = useState(false)
  const [carregando, setCarregando] = useState(false)
  const [salvando, setSalvando] = useState(false)
  const [erro, setErro] = useState('')
  const [sucesso, setSucesso] = useState('')

  async function carregar() {
    setCarregando(true)
    try { setItens(await listarTransportadoras(token)); setErro('') }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível carregar os cadastros.') }
    finally { setCarregando(false) }
  }
  useEffect(() => { void carregar() }, [token])

  function novo() { setIdEdicao(null); setFormulario(vazio); setAberto(true); setErro(''); setSucesso('') }
  function editar(item: Transportadora) {
    setIdEdicao(item.id)
    setFormulario({ tipo: item.tipo, nome: item.nome, documento: item.documento, telefone: item.telefone ?? '', email: item.email ?? '' })
    setAberto(true); setErro(''); setSucesso('')
  }
  async function salvar(evento: FormEvent) {
    evento.preventDefault(); setSalvando(true); setErro(''); setSucesso('')
    const entrada = { ...formulario, nome: formulario.nome.trim(), documento: formulario.documento.replace(/\D/g, ''), telefone: formulario.telefone?.trim() || null, email: formulario.email?.trim() || null }
    try {
      if (idEdicao) { await atualizarTransportadora(token, idEdicao, entrada); setSucesso('Cadastro atualizado.') }
      else { await criarTransportadora(token, entrada); setSucesso('Cadastro criado.') }
      setAberto(false); await carregar()
    } catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível salvar o cadastro.') }
    finally { setSalvando(false) }
  }
  async function desativar(item: Transportadora) {
    if (!window.confirm(`Desativar ${item.nome}? O cadastro será preservado.`)) return
    try { await alterarSituacao(token, item.id, false); setSucesso('Cadastro desativado.'); await carregar() }
    catch (e) { setErro(e instanceof Error ? e.message : 'Não foi possível desativar o cadastro.') }
  }

  return <section className="mx-auto max-w-6xl">
    <Cabecalho titulo="Transportadoras" descricao="Cadastre transportadoras e motoristas autônomos da sua empresa." acao={<button className={primary} onClick={novo}><Plus aria-hidden className="h-4 w-4" />Cadastrar transportadora</button>} />
    <Avisos erro={erro} sucesso={sucesso} />
    {aberto && <form onSubmit={salvar} className={`${panel} mt-6 p-5`}>
      <h2 className="text-lg font-semibold">{idEdicao ? 'Editar cadastro' : 'Novo cadastro'}</h2>
      <div className="mt-4 grid gap-4 sm:grid-cols-2">
        <div><label className={label} htmlFor="tipo-parceiro">Tipo</label><select id="tipo-parceiro" className={input} value={formulario.tipo} onChange={e => setFormulario({ ...formulario, tipo: e.target.value as TransportadoraEntrada['tipo'], documento: '' })}><option value="TRANSPORTADORA">Transportadora (CNPJ)</option><option value="AUTONOMO">Motorista autônomo (CPF)</option></select></div>
        <div><label className={label} htmlFor="nome-parceiro">Nome</label><input id="nome-parceiro" className={input} maxLength={150} required value={formulario.nome} onChange={e => setFormulario({ ...formulario, nome: e.target.value })} /></div>
        <div><label className={label} htmlFor="documento-parceiro">{formulario.tipo === 'AUTONOMO' ? 'CPF' : 'CNPJ'}</label><input id="documento-parceiro" className={input} inputMode="numeric" maxLength={formulario.tipo === 'AUTONOMO' ? 11 : 14} required value={formulario.documento} onChange={e => setFormulario({ ...formulario, documento: e.target.value.replace(/\D/g, '').slice(0, formulario.tipo === 'AUTONOMO' ? 11 : 14) })} /><p className="mt-1 text-xs text-slate-500">Digite somente os números.</p></div>
        <div><label className={label} htmlFor="telefone-parceiro">Telefone (opcional)</label><input id="telefone-parceiro" className={input} type="tel" maxLength={30} value={formulario.telefone ?? ''} onChange={e => setFormulario({ ...formulario, telefone: e.target.value })} /></div>
        <div className="sm:col-span-2"><label className={label} htmlFor="email-parceiro">E-mail de contato (opcional)</label><input id="email-parceiro" className={input} type="email" maxLength={254} value={formulario.email ?? ''} onChange={e => setFormulario({ ...formulario, email: e.target.value })} /></div>
      </div>
      <div className="mt-5 flex gap-3"><button className={primary} disabled={salvando}>{salvando ? 'Salvando…' : 'Salvar'}</button><button type="button" className={secondary} onClick={() => setAberto(false)}>Cancelar</button></div>
    </form>}
    <div data-etapa="RF02" className={`${panel} mt-6 overflow-hidden`}>
      <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4"><h2 className="font-semibold">Cadastros da empresa <span className="font-normal text-slate-500">({itens.length})</span></h2><button className={`${link} oculto-apresentacao inline-flex items-center gap-1.5 text-sm`} disabled={carregando} onClick={() => void carregar()}><RefreshCw aria-hidden className={`h-4 w-4 ${carregando ? 'animate-spin' : ''}`} />{carregando ? 'Atualizando…' : 'Atualizar lista'}</button></div>
      {carregando && itens.length === 0 ? <SkeletonLinhas colunas={5} />
        : itens.length === 0 ? <Vazio icone={Truck} titulo="Cadastre sua primeira transportadora" texto="Inclua as transportadoras e os motoristas autônomos com quem sua empresa trabalha. Depois, configure as tabelas de frete de cada um." acao={<button className={primary} onClick={novo}><Plus aria-hidden className="h-4 w-4" />Cadastrar transportadora</button>} />
          : <div className="overflow-x-auto"><table className="min-w-full text-left text-sm"><thead className="bg-slate-50"><tr>{['Nome', 'Tipo', 'Documento', 'Contato', 'Situação', 'Ações'].map(x => <th key={x} className={th}>{x}</th>)}</tr></thead><tbody className="divide-y divide-slate-200">{itens.map(item => <tr key={item.id} className="hover:bg-slate-50">
            <td className={td}><div className="flex items-center gap-3"><Avatar nome={item.nome} /><span className="font-medium text-slate-900">{item.nome}</span></div></td>
            <td className={`${td} whitespace-nowrap`}><Badge cor={item.tipo === 'AUTONOMO' ? 'amber' : 'blue'}>{item.tipo === 'AUTONOMO' ? 'Autônomo' : 'Transportadora'}</Badge></td>
            <td className={`${td} tabular whitespace-nowrap text-slate-700`}>{documentoFormatado(item.documento)}</td>
            <td className={`${td} text-slate-700`}>{item.telefone || item.email || '—'}{item.telefone && item.email && <div className="text-slate-500">{item.email}</div>}</td>
            <td className={td}><Badge cor={item.ativo ? 'green' : 'slate'}>{item.ativo ? 'Ativo' : 'Inativo'}</Badge></td>
            <td className={`${td} whitespace-nowrap`}><div className="flex gap-4"><button className={link} onClick={() => editar(item)}>Editar</button><button className={link} onClick={() => abrirTabelas(item.id)}>Tabelas de frete</button>{item.ativo && <button className="font-medium text-red-700 hover:underline" onClick={() => void desativar(item)}>Desativar</button>}</div></td>
          </tr>)}</tbody></table></div>}
    </div>
  </section>
}
