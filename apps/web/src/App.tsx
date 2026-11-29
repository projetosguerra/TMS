import { useState, type FormEvent, type ReactNode } from 'react'
import { BarChart3, ClipboardList, LayoutDashboard, LogOut, Menu, Package, ShieldCheck, Table2, Truck, X, type LucideIcon } from 'lucide-react'
import { entrar as autenticar, obterUsuario, type UsuarioDaSessao } from './services/api'
import { DashboardScreen } from './screens/DashboardScreen'
import { FretesScreen } from './screens/FretesScreen'
import { TabelasScreen } from './screens/TabelasScreen'
import { TransportadorasScreen } from './screens/TransportadorasScreen'
import { Avatar, input, label, Mensagem, primary, ToastProvider } from './screens/ui'
import { ApresentacaoProvider, BotaoApresentacao, GuiaApresentacao, IndicadorServidor, useApresentacao, useSaudeServidor, type Secao } from './apresentacao'

const secoes: { id: Secao; titulo: string; icone: LucideIcon }[] = [
  { id: 'dashboard', titulo: 'Painel', icone: LayoutDashboard },
  { id: 'fretes', titulo: 'Fretes', icone: Package },
  { id: 'transportadoras', titulo: 'Transportadoras', icone: Truck },
  { id: 'tabelas', titulo: 'Tabelas de frete', icone: Table2 },
]

export function App() {
  return <ToastProvider><ApresentacaoProvider><Aplicacao /></ApresentacaoProvider></ToastProvider>
}

function Aplicacao() {
  const [token, setToken] = useState<string | null>(null)
  const [usuario, setUsuario] = useState<UsuarioDaSessao | null>(null)
  const [email, setEmail] = useState('')
  const [senha, setSenha] = useState('')
  const [entrando, setEntrando] = useState(false)
  const [erro, setErro] = useState('')
  const [secao, setSecao] = useState<Secao>('dashboard')
  const [menuAberto, setMenuAberto] = useState(false)
  const [transportadoraInicial, setTransportadoraInicial] = useState<string | null>(null)
  const [fretesAtrasados, setFretesAtrasados] = useState(false)
  const [chaveFretes, setChaveFretes] = useState(0)
  const { ativo } = useApresentacao()
  const { saude, tentarDeNovo } = useSaudeServidor(ativo || !token)

  async function fazerLogin(e: FormEvent) {
    e.preventDefault(); setErro(''); setEntrando(true)
    try {
      const accessToken = await autenticar(email.trim(), senha)
      const perfil = await obterUsuario(accessToken)
      setToken(accessToken); setUsuario(perfil); setSenha(''); setSecao('dashboard')
    } catch (falha) {
      setSenha(''); setErro(falha instanceof Error ? falha.message : 'Não foi possível entrar no sistema.')
    } finally { setEntrando(false) }
  }
  function sair() { setToken(null); setUsuario(null); setSenha(''); setSecao('dashboard'); setErro('') }
  function navegar(destino: Secao) { setFretesAtrasados(false); setSecao(destino); setMenuAberto(false) }
  function abrirTabelas(id: string) { setTransportadoraInicial(id); setSecao('tabelas') }
  function abrirAtrasados() { setFretesAtrasados(true); setChaveFretes(k => k + 1); setSecao('fretes') }
  const titulo = secoes.find(x => x.id === secao)?.titulo ?? 'Painel'

  if (!token) return <>
    <TelaLogin email={email} setEmail={setEmail} senha={senha} setSenha={setSenha} entrando={entrando} erro={erro} aoEntrar={fazerLogin}
      indicador={<IndicadorServidor saude={saude} tentarDeNovo={tentarDeNovo} />} />
    <GuiaApresentacao logado={false} irPara={navegar} />
  </>

  return <div className="min-h-screen bg-slate-100 text-slate-900 lg:flex">
    <a href="#conteudo" className="sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-50 focus:bg-white focus:p-3">Ir para o conteúdo</a>
    {menuAberto && <div className="fixed inset-0 z-30 bg-slate-900/40 lg:hidden" aria-hidden onClick={() => setMenuAberto(false)} />}
    <aside className={`fixed inset-y-0 left-0 z-40 w-64 shrink-0 bg-blue-950 text-white transition-transform lg:sticky lg:top-0 lg:h-screen lg:translate-x-0 ${menuAberto ? 'translate-x-0' : '-translate-x-full'}`}>
      <div className="flex h-16 items-center justify-between gap-3 border-b border-blue-900 px-5">
        <span className="flex items-center gap-2 text-base font-semibold tracking-tight"><span className="flex h-8 w-8 items-center justify-center rounded-md bg-white/10"><Truck aria-hidden className="h-5 w-5" /></span>TMS Embarcador</span>
        <button type="button" className="rounded p-1.5 hover:bg-blue-900 lg:hidden" aria-label="Fechar menu" onClick={() => setMenuAberto(false)}><X aria-hidden className="h-5 w-5" /></button>
      </div>
      <nav id="navegacao" aria-label="Navegação principal" className="space-y-1 px-3 py-4">
        <p className="oculto-apresentacao px-3 pb-2 text-xs font-semibold uppercase tracking-wider text-blue-300">Menu</p>
        {secoes.map(item => {
          const atual = secao === item.id
          const Icone = item.icone
          return <button key={item.id} type="button" aria-current={atual ? 'page' : undefined} onClick={() => navegar(item.id)}
            className={`relative flex w-full items-center gap-3 rounded-md px-3 py-2.5 text-left text-sm font-medium ${atual ? 'bg-white text-blue-950 shadow-sm' : 'text-blue-100 hover:bg-blue-900 hover:text-white'}`}>
            {atual && <span aria-hidden className="absolute -left-3 top-1.5 h-[calc(100%-0.75rem)] w-1 rounded-r bg-blue-300" />}
            <Icone aria-hidden className="h-5 w-5 shrink-0" />{item.titulo}
          </button>
        })}
      </nav>
      <p className="oculto-apresentacao absolute inset-x-0 bottom-0 border-t border-blue-900 px-5 py-4 text-xs text-blue-300">Projeto acadêmico · USCS</p>
    </aside>

    <div className="min-w-0 flex-1">
      <header className="sticky top-0 z-20 flex h-16 items-center justify-between gap-3 border-b border-slate-200 bg-white px-4 md:px-8">
        <div className="flex min-w-0 items-center gap-3">
          <button type="button" className="rounded-md border border-slate-300 p-2 text-slate-700 hover:bg-slate-50 lg:hidden" aria-label="Abrir menu" aria-expanded={menuAberto} aria-controls="navegacao" onClick={() => setMenuAberto(true)}><Menu aria-hidden className="h-5 w-5" /></button>
          <span className="truncate text-lg font-semibold text-slate-900">{titulo}</span>
        </div>
        <div className="flex items-center gap-2 md:gap-4">
          {ativo && <span className="hidden md:inline-flex"><IndicadorServidor saude={saude} tentarDeNovo={tentarDeNovo} /></span>}
          <BotaoApresentacao compacto />
          {usuario && <div className="flex items-center gap-3 border-l border-slate-200 pl-3 md:pl-4">
            <Avatar nome={usuario.nome} tamanho="sm" />
            <div className="hidden text-sm leading-tight sm:block"><p className="font-medium text-slate-900">{usuario.nome}</p><p className="text-xs text-slate-500">{usuario.empresa.nome}</p></div>
            <button type="button" onClick={sair} className="inline-flex items-center gap-1.5 rounded-md px-2 py-1.5 text-sm font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900"><LogOut aria-hidden className="h-4 w-4" /><span className="hidden md:inline">Sair</span></button>
          </div>}
        </div>
      </header>
      <main id="conteudo" tabIndex={-1} className="px-4 py-6 md:px-8 md:py-8">
        {secao === 'dashboard' ? <DashboardScreen token={token} abrirAtrasados={abrirAtrasados} />
          : secao === 'fretes' ? <FretesScreen key={chaveFretes} token={token} somenteAtrasadosInicial={fretesAtrasados} />
            : secao === 'transportadoras' ? <TransportadorasScreen token={token} abrirTabelas={abrirTabelas} />
              : <TabelasScreen token={token} transportadoraInicial={transportadoraInicial} />}
      </main>
    </div>
    <GuiaApresentacao logado irPara={navegar} />
  </div>
}

const beneficios: { icone: LucideIcon; texto: string }[] = [
  { icone: ClipboardList, texto: 'Compare cotações de várias transportadoras lado a lado.' },
  { icone: Truck, texto: 'Acompanhe cada envio da coleta até a entrega.' },
  { icone: BarChart3, texto: 'Veja custos e pontualidade em um painel simples.' },
]

function TelaLogin({ email, setEmail, senha, setSenha, entrando, erro, aoEntrar, indicador }: {
  email: string; setEmail: (x: string) => void; senha: string; setSenha: (x: string) => void
  entrando: boolean; erro: string; aoEntrar: (e: FormEvent) => void; indicador: ReactNode
}) {
  return <div className="min-h-screen bg-slate-100 text-slate-900 md:grid md:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
    <section className="flex flex-col justify-between bg-blue-950 px-6 py-8 text-white md:px-12 md:py-12">
      <div className="flex items-center gap-2 text-lg font-semibold"><span className="flex h-9 w-9 items-center justify-center rounded-md bg-white/10"><Truck aria-hidden className="h-5 w-5" /></span>TMS Embarcador</div>
      <div className="mt-8 max-w-md md:mt-0">
        <h2 className="text-2xl font-semibold leading-tight md:text-3xl">Contrate e acompanhe seus fretes em um só lugar.</h2>
        <p className="mt-3 text-blue-200">Feito para micro e pequenas empresas que enviam mercadorias.</p>
        <ul className="mt-8 hidden space-y-4 sm:block">
          {beneficios.map(({ icone: Icone, texto }) => <li key={texto} className="flex items-start gap-3"><span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-md bg-white/10"><Icone aria-hidden className="h-5 w-5" /></span><span className="pt-1.5 text-blue-50">{texto}</span></li>)}
        </ul>
      </div>
      <p className="mt-8 hidden text-xs text-blue-300 md:block">Projeto acadêmico · USCS</p>
    </section>
    <section className="flex flex-col px-5 py-6 md:px-12">
      <div className="flex flex-wrap items-center justify-end gap-3">{indicador}<BotaoApresentacao compacto /></div>
      <div className="flex flex-1 items-center justify-center py-10">
        <div data-etapa="RF01" className="w-full max-w-md rounded-lg border border-slate-200 bg-white p-6 shadow-sm md:p-8" aria-labelledby="titulo-login">
          <h1 id="titulo-login" className="text-2xl font-semibold tracking-tight">Entrar no TMS</h1>
          <p className="mt-2 text-sm text-slate-600">Use o e-mail e a senha cadastrados para a sua empresa.</p>
          <Mensagem texto={erro} />
          <form className="mt-6 space-y-4" onSubmit={aoEntrar}>
            <div><label className={label} htmlFor="email-login">E-mail</label><input className={input} id="email-login" type="email" autoComplete="username" required value={email} onChange={e => setEmail(e.target.value)} /></div>
            <div><label className={label} htmlFor="senha-login">Senha</label><input className={input} id="senha-login" type="password" autoComplete="current-password" required value={senha} onChange={e => setSenha(e.target.value)} /></div>
            <button disabled={entrando} className={`${primary} w-full`}>{entrando ? 'Entrando…' : 'Entrar'}</button>
          </form>
          <p className="mt-6 flex items-center gap-2 text-xs text-slate-500"><ShieldCheck aria-hidden className="h-4 w-4" />Cada empresa vê apenas os próprios dados.</p>
        </div>
      </div>
    </section>
  </div>
}
