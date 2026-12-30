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

// Renderiza fórmulas LaTeX (KaTeX). Delimitadores: \( ... \) em linha e \[ ... \] em destaque.
// Não usamos $...$ porque o texto tem muito "R$" (valores em reais).
function renderMath(el) {
  if (!el || !window.renderMathInElement) return;
  window.renderMathInElement(el, {
    delimiters: [
      { left: '\\[', right: '\\]', display: true },
      { left: '\\(', right: '\\)', display: false },
    ],
    throwOnError: false,
  });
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
    const tentativasDisc = listasDisc.map((l) => tentativaDaLista(l.id)).filter(Boolean);
    const finalizadas = tentativasDisc.filter((t) => t.finalizada).length;
    const totalAcertos = tentativasDisc.reduce((s, t) => s + (t.acertos || 0), 0);
    const totalQuestoes = tentativasDisc.reduce((s, t) => s + (t.total_questoes || 0), 0);
    const pct = totalQuestoes ? ((totalAcertos / totalQuestoes) * 100).toFixed(1) : '0.0';
    const semInfo = contarSemanasDisciplina(disc);

    return `
      <div class="card">
        <h3>${disc}</h3>
        <div class="meta">
          Semanas no plano: <strong>${semInfo.texto}</strong><br/>
          Listas finalizadas: <strong>${finalizadas}/${listasDisc.length}</strong><br/>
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
      if (lista) iniciarOuAbrirLista(lista);
    };
  });
}

async function carregarObservacaoAula(aulaId, etapaIndex) {
  if (!usuarioId) return '';
  const { data } = await supabase
    .from('observacoes_aula')
    .select('texto')
    .eq('user_id', usuarioId)
    .eq('aula_id', aulaId)
    .eq('etapa_index', etapaIndex)
    .maybeSingle();
  return data?.texto || '';
}

async function salvarObservacaoAula(aulaId, etapaIndex, texto) {
  if (!usuarioId) return;
  await supabase.from('observacoes_aula').upsert(
    {
      user_id: usuarioId,
      aula_id: aulaId,
      etapa_index: etapaIndex,
      texto,
      updated_at: new Date().toISOString(),
    },
    { onConflict: 'user_id,aula_id,etapa_index' }
  );
}

function abrirTrilhaAula(aula) {
  aulaState = { aula, pagina: 0 };
  document.getElementById('aulas-lista').classList.add('hidden');
  document.getElementById('aula-trilha').classList.remove('hidden');
  renderPaginaAula();
}

async function renderPaginaAula() {
  const { aula, pagina } = aulaState;
  const box = document.getElementById('aula-trilha');
  const trilha = Array.isArray(aula.trilha) ? aula.trilha : [];

  if (!trilha.length) {
    box.innerHTML = `
      <div class="panel">
        <button class="btn-ghost" id="voltar-lista-aulas">← Voltar às aulas de ${aula.disciplina}</button>
        <p class="meta" style="margin-top:1rem;">Nenhuma página cadastrada nesta aula ainda.</p>
      </div>
    `;
    document.getElementById('voltar-lista-aulas').onclick = () => abrirAulasDisciplina(aula.disciplina);
    return;
  }

  const etapa = trilha[pagina];
  const pct = Math.round(((pagina + 1) / trilha.length) * 100);
  const obsTexto = await carregarObservacaoAula(aula.id, pagina);

  box.innerHTML = `
    <div class="panel">
      <div class="aula-topo">
        <button class="btn-ghost" id="voltar-lista-aulas">← Voltar às aulas de ${aula.disciplina}</button>
        <span class="meta"><strong>Página ${pagina + 1} de ${trilha.length}</strong> (${pct}%)</span>
      </div>

      <div class="progress-bar" style="height:8px;background:#e5e7eb;border-radius:999px;overflow:hidden;margin:.75rem 0;">
        <div style="width:${pct}%;height:100%;background:#2563eb;"></div>
      </div>

      <div class="pagina-nav-chips">
        ${trilha.map((_, i) => `
          <button class="num-btn ${i === pagina ? 'atual' : ''}" data-ir-pag="${i}">${i + 1}</button>
        `).join('')}
      </div>

      <h2 class="section-title" style="margin-top:1rem;">Aula ${aula.numero} - ${fmtData(aula.data_aula)} · ${aula.titulo}</h2>

      <article class="trilha-step">
        <h3>${etapa.titulo}</h3>
        <div style="line-height:1.65;margin-top:.5rem;">${formatarMarkdownSimples(etapa.conteudo)}</div>
      </article>

      <div class="obs-box observacao-box">
        <label for="obs-etapa"><strong>Suas observações nesta etapa</strong></label>
        <textarea id="obs-etapa" rows="4" placeholder="Anote dúvidas, macetes ou pontos para revisar...">${obsTexto}</textarea>
        <div class="obs-acoes" style="margin-top:.5rem;">
          <button class="btn-primary" id="btn-salvar-obs">Salvar observação</button>
          <span id="obs-status" class="meta"></span>
        </div>
      </div>

      <div class="pagina-controles" style="margin-top:1rem;">
        <button class="btn-ghost" id="btn-pag-ant" ${pagina === 0 ? 'disabled' : ''}>← Anterior</button>
        <button class="btn-primary" id="btn-pag-prox" ${pagina === trilha.length - 1 ? 'disabled' : ''}>Próxima →</button>
      </div>
    </div>
  `;

  renderMath(box);

  document.getElementById('voltar-lista-aulas').onclick = () => abrirAulasDisciplina(aula.disciplina);
  document.getElementById('btn-pag-ant').onclick = () => {
    if (aulaState.pagina > 0) { aulaState.pagina--; renderPaginaAula(); }
  };
  document.getElementById('btn-pag-prox').onclick = () => {
    if (aulaState.pagina < trilha.length - 1) { aulaState.pagina++; renderPaginaAula(); }
  };
  box.querySelectorAll('[data-ir-pag]').forEach((b) => {
    b.onclick = () => { aulaState.pagina = Number(b.dataset.irPag); renderPaginaAula(); };
  });
  document.getElementById('btn-salvar-obs').onclick = async () => {
    const val = document.getElementById('obs-etapa').value;
    await salvarObservacaoAula(aula.id, pagina, val);
    const st = document.getElementById('obs-status');
    st.textContent = 'Salvo!';
    setTimeout(() => { st.textContent = ''; }, 2000);
  };
}

// ===== LISTAS (PERSISTÊNCIA CONTÍNUA + FINALIZAÇÃO) =====
function abrirListasDisciplina(disc) {
  document.getElementById('listas-disciplinas').classList.add('hidden');
  document.getElementById('lista-execucao').classList.add('hidden');
  const box = document.getElementById('listas-tabela');
  box.classList.remove('hidden');

  const listas = listasCache.filter((l) => l.disciplina === disc);
  let somaAcertos = 0;
  let somaTotal = 0;
  let totalFinalizadas = 0;

  const linhas = listas.map((l) => {
    const t = tentativaDaLista(l.id);
    const iniciada = t && t.total_questoes > 0;
    const finalizada = Boolean(t?.finalizada);

    if (finalizada) totalFinalizadas++;
    if (iniciada) {
      somaAcertos += t.acertos || 0;
      somaTotal += t.total_questoes || 0;
    }

    const statusBadge = finalizada
      ? `<span class="badge badge-ok">Finalizada</span>`
      : `<span class="badge badge-pendente">Pendente</span>`;

    return `
      <tr>
        <td><button class="link" data-lista-id="${l.id}">Lista de exercícios ${l.numero} - ${fmtData(l.data_lista)}</button></td>
        <td>${statusBadge}</td>
        <td>${iniciada ? `${t.acertos || 0}/${t.total_questoes}` : '—'}</td>
        <td>${iniciada ? `${Number(t.percentual || 0).toFixed(1)}%` : '—'}</td>
      </tr>
    `;
  }).join('');

  const pctTotal = somaTotal > 0 ? `${((somaAcertos / somaTotal) * 100).toFixed(1)}%` : '—';
  const acertosTotal = somaTotal > 0 ? `${somaAcertos}/${somaTotal}` : '—';

  box.innerHTML = `
    <div class="panel">
      <button class="btn-ghost" id="voltar-listas-disc">← Disciplinas</button>
      <h2 class="section-title">Listas — ${disc}</h2>
      ${listas.length ? `
        <table class="table">
          <thead>
            <tr>
              <th>Lista</th>
              <th>Status</th>
              <th>Acertos</th>
              <th>%</th>
            </tr>
          </thead>
          <tbody>
            ${linhas}
          </tbody>
          <tfoot>
            <tr class="total-row">
              <td><strong>Total</strong></td>
              <td><strong>${totalFinalizadas}/${listas.length} finalizadas</strong></td>
              <td><strong>${acertosTotal}</strong></td>
              <td><strong>${pctTotal}</strong></td>
            </tr>
          </tfoot>
        </table>
      ` : '<p class="meta">Nenhuma lista cadastrada ainda.</p>'}
    </div>
  `;

  document.getElementById('voltar-listas-disc').onclick = () => {
    box.classList.add('hidden');
    document.getElementById('listas-disciplinas').classList.remove('hidden');
  };

  box.querySelectorAll('[data-lista-id]').forEach((b) => {
    b.onclick = () => iniciarOuAbrirLista(listasCache.find((l) => l.id === b.dataset.listaId));
  });
}

async function atualizarResumoTentativa(extras = {}) {
  const total = execState.questoes.length;
  const acertos = execState.questoes.filter((q) => execState.respostas[q.id]?.travada && execState.respostas[q.id]?.correta).length;
  const pct = total ? Number(((acertos / total) * 100).toFixed(2)) : 0;

  const payload = { acertos, total_questoes: total, percentual: pct, ...extras };

  await supabase
    .from('tentativas_lista')
    .update(payload)
    .eq('id', execState.tentativa.id);

  Object.assign(execState.tentativa, payload);

  const idx = tentativasCache.findIndex((t) => t.id === execState.tentativa.id);
  if (idx >= 0) {
    tentativasCache[idx] = { ...execState.tentativa };
  }
  renderVisaoGeral();
}

async function iniciarOuAbrirLista(lista) {
  const { data: questoes } = await supabase
    .from('questoes')
    .select('*')
    .eq('lista_id', lista.id)
    .order('ordem');

  let tentativa = tentativaDaLista(lista.id);
  if (!tentativa) {
    const { data: nova } = await supabase
      .from('tentativas_lista')
      .insert([{
        lista_id: lista.id,
        usuario: usuarioAtual,
        total_questoes: (questoes || []).length,
        acertos: 0,
        percentual: 0,
        finalizada: false,
      }])
      .select()
      .single();
    tentativa = nova;
    if (tentativa) tentativasCache.unshift(tentativa);
  }

  const { data: salvas } = await supabase
    .from('respostas_questoes')
    .select('*')
    .eq('tentativa_id', tentativa.id);

  const respostas = {};
  (salvas || []).forEach((s) => {
    respostas[s.questao_id] = {
      alternativa_escolhida: s.alternativa_escolhida,
      correta: s.correta,
      observacao: s.observacao || '',
      travada: true,
    };
  });

  execState = {
    lista,
    questoes: questoes || [],
    tentativa,
    respostas,
    indice: 0,
    mostrarResolucao: false,
  };

  document.getElementById('listas-disciplinas').classList.add('hidden');
  document.getElementById('listas-tabela').classList.add('hidden');
  document.getElementById('lista-execucao').classList.remove('hidden');
  renderQuestaoAtual();
}

function renderQuestaoAtual() {
  const box = document.getElementById('lista-execucao');
  const q = execState.questoes[execState.indice];
  if (!q) {
    box.innerHTML = `<div class="panel"><p>Esta lista ainda não tem questões.</p></div>`;
    return;
  }

  const r = execState.respostas[q.id] || {};
  const travada = !!r.travada;
  const altEntries = Object.entries(q.alternativas || {});
  const respondidas = execState.questoes.filter((item) => execState.respostas[item.id]?.travada).length;
  const isUltima = execState.indice === execState.questoes.length - 1;
  const statusLista = execState.tentativa?.finalizada
    ? '<span class="badge badge-ok" style="margin-left:.5rem;">Finalizada</span>'
    : '';

  box.innerHTML = `
    <div class="exec-layout">
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem;flex-wrap:wrap;gap:.5rem;">
          <div>
            <button id="btn-voltar-listas-tab" class="btn-ghost" style="margin-right:.5rem;">← Listas</button>
            <strong>Lista ${execState.lista.numero} — Questão ${execState.indice + 1}/${execState.questoes.length}</strong>
            ${statusLista}
          </div>
          <span class="meta">Respondidas: <strong>${respondidas}/${execState.questoes.length}</strong></span>
        </div>

        <p style="margin-bottom:1rem;line-height:1.5;">${q.enunciado}</p>

        <div id="alternativas">
          ${altEntries.map(([letra, texto]) => {
            let cls = 'alternativa';
            if (r.alternativa_escolhida === letra && !travada) cls += ' selecionada';
            if (travada && letra === q.correta) cls += ' correta';
            else if (travada && r.alternativa_escolhida === letra && letra !== q.correta) cls += ' errada';
            return `<div class="${cls}" data-letra="${letra}"><strong>${letra})</strong> <span>${texto}</span></div>`;
          }).join('')}
        </div>

        <div class="actions-row">
          ${!travada ? `<button id="btn-responder" class="btn-primary">Responder</button>` : `
            <button id="btn-resolucao" class="btn-primary">Resolução</button>
            <button id="btn-refazer-q" class="btn-ghost">Responder novamente</button>
          `}
          <button id="btn-voltar-q" class="btn-ghost" ${execState.indice === 0 ? 'disabled' : ''}>← Anterior</button>
          ${isUltima
            ? `<button id="btn-finalizar-lista" class="btn-primary btn-success">Finalizar Lista</button>`
            : `<button id="btn-avancar-q" class="btn-ghost">Próxima →</button>`
          }
        </div>

        ${travada ? `
          <div class="obs-box">
            <label for="campo-obs"><strong>Observações</strong></label>
            <textarea id="campo-obs" placeholder="Anote o motivo do erro, fórmula ou dica...">${r.observacao || ''}</textarea>
          </div>
        ` : ''}

        ${travada && execState.mostrarResolucao ? `
          <div class="resolucao-box"><strong>Resolução:</strong><p style="margin-top:.35rem;">${q.resolucao}</p></div>
        ` : ''}
      </div>

      <aside class="panel">
        <strong>Questões</strong>
        <div class="nav-numeros">
          ${execState.questoes.map((item, i) => {
            const ri = execState.respostas[item.id];
            let cls = 'num-btn';
            if (i === execState.indice) cls += ' atual';
            if (ri?.travada) cls += ri.correta ? ' ok' : ' nok';
            return `<button class="${cls}" data-ir-q="${i}">${i + 1}</button>`;
          }).join('')}
        </div>
        <button id="btn-refazer-lista" class="btn-danger" style="width:100%;margin-top:1rem;">Refazer lista</button>
      </aside>
    </div>
  `;

  renderMath(box);

  document.getElementById('btn-voltar-listas-tab').onclick = () => abrirListasDisciplina(execState.lista.disciplina);

  box.querySelectorAll('.alternativa').forEach((el) => {
    if (travada) return;
    el.onclick = () => {
      execState.respostas[q.id] = { ...r, alternativa_escolhida: el.dataset.letra };
      renderQuestaoAtual();
    };
  });

  const btnResponder = document.getElementById('btn-responder');
  if (btnResponder) {
    btnResponder.onclick = async () => {
      const escolhida = execState.respostas[q.id]?.alternativa_escolhida;
      if (!escolhida) return;
      const correta = escolhida === q.correta;
      execState.respostas[q.id] = { alternativa_escolhida: escolhida, correta, observacao: r.observacao || '', travada: true };
      await supabase.from('respostas_questoes').upsert({
        tentativa_id: execState.tentativa.id,
        questao_id: q.id,
        alternativa_escolhida: escolhida,
        correta,
        observacao: r.observacao || '',
      }, { onConflict: 'tentativa_id,questao_id' });
      await atualizarResumoTentativa();
      renderQuestaoAtual();
    };
  }

  const btnResolucao = document.getElementById('btn-resolucao');
  if (btnResolucao) {
    btnResolucao.onclick = () => {
      execState.mostrarResolucao = !execState.mostrarResolucao;
      renderQuestaoAtual();
    };
  }

  const btnRefazerQ = document.getElementById('btn-refazer-q');
  if (btnRefazerQ) {
    btnRefazerQ.onclick = async () => {
      await supabase.from('respostas_questoes')
        .delete()
        .eq('tentativa_id', execState.tentativa.id)
        .eq('questao_id', q.id);
      delete execState.respostas[q.id];
      execState.mostrarResolucao = false;
      await atualizarResumoTentativa();
      renderQuestaoAtual();
    };
  }

  const campoObs = document.getElementById('campo-obs');
  if (campoObs) {
    campoObs.onchange = async () => {
      execState.respostas[q.id].observacao = campoObs.value;
      await supabase.from('respostas_questoes')
        .update({ observacao: campoObs.value })
        .eq('tentativa_id', execState.tentativa.id)
        .eq('questao_id', q.id);
    };
  }

  document.getElementById('btn-voltar-q').onclick = () => {
    execState.indice--;
    execState.mostrarResolucao = false;
    renderQuestaoAtual();
  };

  const btnAvancar = document.getElementById('btn-avancar-q');
  if (btnAvancar) {
    btnAvancar.onclick = () => {
      execState.indice++;
      execState.mostrarResolucao = false;
      renderQuestaoAtual();
    };
  }

  const btnFinalizar = document.getElementById('btn-finalizar-lista');
  if (btnFinalizar) {
    btnFinalizar.onclick = async () => {
      const emBranco = execState.questoes.length - respondidas;
      if (emBranco > 0) {
        const msg = `Você ainda tem ${emBranco} ${emBranco === 1 ? 'questão em branco' : 'questões em branco'}. Ao finalizar a lista, ${emBranco === 1 ? 'ela será considerada errada' : 'elas serão consideradas erradas'}. Deseja finalizar mesmo assim?`;
        if (!confirm(msg)) return;
      }
      await atualizarResumoTentativa({
        finalizada: true,
        finalizada_em: new Date().toISOString(),
      });
      abrirListasDisciplina(execState.lista.disciplina);
    };
  }

  document.getElementById('btn-refazer-lista').onclick = async () => {
    if (!confirm('Tem certeza que deseja zerar todas as respostas desta lista?')) return;
    await supabase.from('respostas_questoes').delete().eq('tentativa_id', execState.tentativa.id);
    execState.respostas = {};
    execState.indice = 0;
    execState.mostrarResolucao = false;
    await atualizarResumoTentativa({ finalizada: false, finalizada_em: null });
    renderQuestaoAtual();
  };

  box.querySelectorAll('[data-ir-q]').forEach((b) => {
    b.onclick = () => {
      execState.indice = Number(b.dataset.irQ);
      execState.mostrarResolucao = false;
      renderQuestaoAtual();
    };
  });
}

// ===== CRONOGRAMA =====
function renderCronograma() {
  const grid = document.getElementById('cronograma-grid');
  if (!grid) return;

  const disc = document.getElementById('filtro-disc')?.value || '';
  const dataInicio = document.getElementById('filtro-inicio')?.value || '';
  const dataFim = document.getElementById('filtro-fim')?.value || '';
  const hoje = dataLocalISO();

  const lista = filtrarCronograma({ disciplina: disc, dataInicio, dataFim });

  if (!lista.length) {
    grid.innerHTML = `<div class="panel"><p class="meta">Nenhuma semana encontrada para esse filtro.</p></div>`;
    return;
  }

  grid.innerHTML = lista.map((s) => {
    const isAtual = s.data <= hoje && hoje <= s.dataFim;
    return `
      <div class="panel semana-card disc-${slugDisciplina(s.disciplina)} ${isAtual ? 'atual' : ''}">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.35rem;">
          <strong>Semana ${s.semana} · ${s.disciplina}</strong>
          ${isAtual ? '<span class="meta"><strong>Atual</strong></span>' : `<span class="meta">${fmtData(s.data)}</span>`}
        </div>
        <div class="meta" style="margin-bottom:.4rem;">${fmtData(s.data)} a ${fmtData(s.dataFim)}</div>
        <p style="font-size:.92rem;color:#374151;">${s.topicoA}</p>
        <p style="font-size:.92rem;color:#374151;margin-top:.2rem;">${s.topicoB}</p>
      </div>
    `;
  }).join('');
}

['filtro-disc', 'filtro-inicio', 'filtro-fim'].forEach((id) => {
  const el = document.getElementById(id);
  if (el) el.addEventListener('change', renderCronograma);
});

const btnLimparFiltros = document.getElementById('btn-limpar-filtros');
if (btnLimparFiltros) {
  btnLimparFiltros.addEventListener('click', () => {
    document.getElementById('filtro-disc').value = '';
    document.getElementById('filtro-inicio').value = '';
    document.getElementById('filtro-fim').value = '';
    renderCronograma();
  });
}
