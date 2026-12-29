import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY, FUVEST_DATA, TOTAL_SEMANAS, SEMANA_INICIAL, USUARIOS_EMAIL } from './config.js';
import { CRONOGRAMA, dataLocalISO, obterSemanaAtual, contarSemanasDisciplina, filtrarCronograma } from './cronograma.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const DISCIPLINAS = ['Matemática', 'Física', 'Química', 'Biologia'];

let usuarioAtual = null;
let usuarioId = null;
let aulasCache = [];
let listasCache = [];
let tentativasCache = [];

// Estado da execução da lista
let execState = {
  lista: null,
  questoes: [],
  tentativa: null,
  respostas: {}, // { questao_id: { alternativa_escolhida, correta, observacao, travada } }
  indice: 0,
  mostrarResolucao: false,
};

// Estado da trilha de aula paginada
let aulaState = {
  aula: null,
  pagina: 0,
};

const fmtData = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}`;
};

const slugDisciplina = (disc) =>
  (disc || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase();

function formatarMarkdownSimples(texto = '') {
  return texto
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/^### (.*)$/gm, '<h4>$1</h4>')
    .replace(/^## (.*)$/gm, '<h3>$1</h3>')
    .replace(/\*\*(.*?)\*\*/g, '<strong>$1</strong>')
    .replace(/`([^`]+)`/g, '<code>$1</code>')
    .replace(/\n/g, '<br/>');
}

// ===== LOGIN =====
document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('login-usuario').value;
  const senha = document.getElementById('login-senha').value;
  const erroEl = document.getElementById('login-erro');
  erroEl.textContent = '';

  const { data, error } = await supabase.auth.signInWithPassword({
    email: USUARIOS_EMAIL[nome],
    password: senha,
  });

  if (error) {
    erroEl.textContent = 'Usuário ou senha inválidos.';
    return;
  }

  usuarioAtual = nome;
  usuarioId = data.user?.id || null;
  document.getElementById('usuario-atual').textContent = nome;
  document.getElementById('tela-login').classList.add('hidden');
  document.getElementById('app').classList.remove('hidden');
  await carregarTudo();
});

document.getElementById('btn-sair').addEventListener('click', async () => {
  await supabase.auth.signOut();
  location.reload();
});

// ===== NAVEGAÇÃO =====
document.querySelectorAll('.nav-btn').forEach((btn) => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach((b) => b.classList.remove('active'));
    document.querySelectorAll('.tab').forEach((t) => t.classList.remove('active'));
    btn.classList.add('active');
    document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
  });
});

async function carregarTudo() {
  const [{ data: aulas }, { data: listas }, { data: tentativas }] = await Promise.all([
    supabase.from('aulas').select('*').order('numero'),
    supabase.from('listas').select('*').order('numero'),
    supabase.from('tentativas_lista').select('*').eq('usuario', usuarioAtual).order('iniciada_em', { ascending: false }),
  ]);

  aulasCache = aulas || [];
  listasCache = listas || [];
  tentativasCache = tentativas || [];

  renderVisaoGeral();
  renderCardsDisciplinas('aulas-disciplinas', abrirAulasDisciplina);
  renderCardsDisciplinas('listas-disciplinas', abrirListasDisciplina);
  renderCronograma();
}

// ===== VISÃO GERAL =====
function calcularDiasRestantes() {
  const hoje = new Date();
  const prova = new Date(`${FUVEST_DATA}T00:00:00`);
  const diff = Math.ceil((prova - hoje) / (1000 * 60 * 60 * 24));
  return diff > 0 ? `${diff} dias` : 'Dia da prova!';
}

function tentativaDaLista(listaId) {
  return tentativasCache.find((t) => t.lista_id === listaId) || null;
}

function renderVisaoGeral() {
  document.getElementById('dias-restantes').textContent = calcularDiasRestantes();

  const semanaAtualObj = obterSemanaAtual() || CRONOGRAMA.find((c) => c.semana === SEMANA_INICIAL) || CRONOGRAMA[0];
  document.getElementById('contador-semanas').textContent = `${semanaAtualObj.semana}/${TOTAL_SEMANAS}`;

  document.getElementById('box-semana-atual').innerHTML = `
    <strong>Semana ${semanaAtualObj.semana} (${fmtData(semanaAtualObj.data)} a ${fmtData(semanaAtualObj.dataFim)}) — ${semanaAtualObj.disciplina}</strong>
    <p style="margin-top:.4rem;color:#4b5563;">${semanaAtualObj.topicoA} | ${semanaAtualObj.topicoB}</p>
  `;

  const grid = document.getElementById('cards-disciplinas-overview');
  grid.innerHTML = DISCIPLINAS.map((disc) => {
    const listasDisc = listasCache.filter((l) => l.disciplina === disc);
    const tentativasDisc = listasDisc.map((l) => tentativaDaLista(l.id)).filter((t) => t && (t.acertos > 0 || t.percentual > 0));
    const totalAcertos = tentativasDisc.reduce((s, t) => s + (t.acertos || 0), 0);
    const totalQuestoes = tentativasDisc.reduce((s, t) => s + (t.total_questoes || 0), 0);
    const pct = totalQuestoes ? ((totalAcertos / totalQuestoes) * 100).toFixed(1) : '0.0';
    const semInfo = contarSemanasDisciplina(disc);

    return `
      <div class="card">
        <h3>${disc}</h3>
        <div class="meta">
          Semanas no plano: <strong>${semInfo.texto}</strong><br/>
          Listas iniciadas: <strong>${tentativasDisc.length}/${listasDisc.length}</strong><br/>
          Acertos: <strong>${pct}%</strong>
        </div>
      </div>
    `;
  }).join('');
}

// ===== CARDS GENÉRICOS POR DISCIPLINA =====
function renderCardsDisciplinas(containerId, onClick) {
  const el = document.getElementById(containerId);
  el.innerHTML = '';
  DISCIPLINAS.forEach((disc) => {
    const div = document.createElement('div');
    div.className = 'card';
    div.innerHTML = `<h3>${disc}</h3><p class="meta">Clique para abrir</p>`;
    div.addEventListener('click', () => onClick(disc));
    el.appendChild(div);
  });
}

// ===== AULAS (PAGINADAS + OBSERVAÇÕES) =====
function abrirAulasDisciplina(disc) {
  document.getElementById('aulas-disciplinas').classList.add('hidden');
  document.getElementById('aula-trilha').classList.add('hidden');
  const box = document.getElementById('aulas-lista');
  box.classList.remove('hidden');

  const aulas = aulasCache.filter((a) => a.disciplina === disc);
  box.innerHTML = `
    <div class="panel">
      <button class="btn-ghost" id="voltar-aulas-disc">← Disciplinas</button>
      <h2 class="section-title">Aulas — ${disc}</h2>
      ${aulas.length ? `
        <table class="table">
          <thead><tr><th>Aula</th><th>Ação</th></tr></thead>
          <tbody>
            ${aulas.map((a) => {
              const lista = listasCache.find((l) => l.aula_id === a.id);
              return `
                <tr>
                  <td><button class="link" data-aula-id="${a.id}">Aula ${a.numero} - ${fmtData(a.data_aula)}</button></td>
                  <td>${lista ? `<button class="link" data-ir-lista="${lista.id}">Lista de exercícios</button>` : '—'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
        </table>
      ` : '<p class="meta">Nenhuma aula cadastrada ainda.</p>'}
    </div>
  `;

  document.getElementById('voltar-aulas-disc').onclick = () => {
    box.classList.add('hidden');
    document.getElementById('aulas-disciplinas').classList.remove('hidden');
  };

  box.querySelectorAll('[data-aula-id]').forEach((b) => {
    b.onclick = () => abrirTrilhaAula(aulasCache.find((a) => a.id === b.dataset.aulaId));
  });

  box.querySelectorAll('[data-ir-lista]').forEach((b) => {
    b.onclick = () => {
      document.querySelector('[data-tab="listas"]').click();
      const lista = listasCache.find((l) => l.id === b.dataset.irLista);
