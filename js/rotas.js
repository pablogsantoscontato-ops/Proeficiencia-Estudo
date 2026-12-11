/* Rotas com # (funciona no GitHub Pages sem erro 404 ao recarregar). */
export const PAGINAS = [
  { id: 'dashboard', titulo: 'Painel', icone: 'dashboard', grupo: 'Acompanhar', principal: true },
  { id: 'registrar', titulo: 'Registrar estudo', icone: 'registrar', grupo: 'Acompanhar', principal: true },
  { id: 'estatisticas', titulo: 'Estatísticas', icone: 'estatisticas', grupo: 'Acompanhar', principal: true },
  { id: 'calendario', titulo: 'Calendário', icone: 'calendario', grupo: 'Acompanhar', principal: true },
  { id: 'provas', titulo: 'Provas e notas', icone: 'capelo', grupo: 'Acompanhar', so: 'faculdade' },
  { id: 'metas', titulo: 'Metas e matérias', icone: 'metas', grupo: 'Acompanhar' },
  { id: 'foco', titulo: 'Timer de foco', icone: 'timer', grupo: 'Ferramentas' },
  { id: 'assistente', titulo: 'Lumi, a corujinha', icone: 'assistente', grupo: 'Ferramentas' },
  { id: 'perguntas', titulo: 'Perguntas (FAQ)', icone: 'perguntas', grupo: 'Conteúdo' },
  { id: 'dicas', titulo: 'Técnicas de estudo', icone: 'dicas', grupo: 'Conteúdo' },
  { id: 'ajuda', titulo: 'Ajuda', icone: 'ajuda', grupo: 'Conteúdo' },
  { id: 'sobre', titulo: 'Sobre', icone: 'sobre', grupo: 'Conteúdo' },
  { id: 'conta', titulo: 'Minha conta', icone: 'usuario', grupo: 'Sistema' },
  { id: 'perfil', titulo: 'Meu perfil', icone: 'capelo', grupo: 'Sistema', comConta: true },
  { id: 'config', titulo: 'Configurações', icone: 'config', grupo: 'Sistema' },
];
export const ALIASES = { 'esqueci-senha': 'conta?modo=esqueci', esqueci: 'conta?modo=esqueci', 'recuperar-senha': 'conta?modo=esqueci', 'senha-nova': 'conta?nova=1', 'criar-conta': 'conta?modo=criar', 'meu-perfil': 'perfil', login: 'conta', entrar: 'conta', cadastro: 'conta', cadastrar: 'conta', registrar_conta: 'conta', faq: 'perguntas', configuracoes: 'config', inicio: 'dashboard', painel: 'dashboard', timer: 'foco', pomodoro: 'foco', materias: 'metas', notas: 'provas', prova: 'provas', semestre: 'provas', faculdade: 'provas', chat: 'assistente', lumi: 'assistente' };

export function lerRota() {
  let h = '';
  try { h = decodeURIComponent(location.hash.replace(/^#\/?/, '')); } catch { h = ''; }
  const [caminho, qs = ''] = h.split('?');
  let id = (caminho || 'dashboard').toLowerCase();
  let params = {};
  try { params = Object.fromEntries(new URLSearchParams(qs)); } catch { params = {}; }
  if (ALIASES[id]) {
    const [alvo, extra = ''] = ALIASES[id].split('?');
    id = alvo;
    params = { ...Object.fromEntries(new URLSearchParams(extra)), ...params };
  }
  if (!PAGINAS.some((p) => p.id === id)) id = 'dashboard';
  return { id, params };
}

export function ir(id, params) {
  const qs = params ? '?' + new URLSearchParams(params).toString() : '';
  const novo = '#' + id + qs;
  if (location.hash === novo) window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = novo;
}
