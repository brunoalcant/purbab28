import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { SUPABASE_URL, SUPABASE_ANON_KEY, FUVEST_DATA, TOTAL_SEMANAS, SEMANA_INICIAL, USUARIOS_EMAIL } from './config.js';
import { CRONOGRAMA } from './cronograma.js';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);
const DISCIPLINAS = ['Matemática', 'Física', 'Química', 'Biologia'];

let usuarioAtual = null;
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

const fmtData = (iso) => {
  if (!iso) return '';
  const [y, m, d] = iso.slice(0, 10).split('-');
  return `${d}/${m}`;
};

// ===== LOGIN =====
document.getElementById('form-login').addEventListener('submit', async (e) => {
  e.preventDefault();
  const nome = document.getElementById('login-usuario').value;
  const senha = document.getElementById('login-senha').value;
  const erroEl = document.getElementById('login-erro');
  erroEl.textContent = '';

  const { error } = await supabase.auth.signInWithPassword({
    email: USUARIOS_EMAIL[nome],
    password: senha,
  });

  if (error) {
    erroEl.textContent = 'Usuário ou senha inválidos.';
    return;
  }

  usuarioAtual = nome;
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
}

// ===== VISÃO GERAL =====
function calcularDiasRestantes() {
  const hoje = new Date();
  const prova = new Date(`${FUVEST_DATA}T00:00:00`);
  const diff = Math.ceil((prova - hoje) / (1000 * 60 * 60 * 24));
  return diff > 0 ? `${diff} dias` : 'Dia da prova!';
}

function melhorTentativa(listaId) {
  const finalizadas = tentativasCache.filter((t) => t.lista_id === listaId && t.status === 'finalizada');
  if (!finalizadas.length) return null;
  return finalizadas.sort((a, b) => b.acertos - a.acertos)[0];
}

function renderVisaoGeral() {
  document.getElementById('dias-restantes').textContent = calcularDiasRestantes();
  document.getElementById('contador-semanas').textContent = `${SEMANA_INICIAL}/${TOTAL_SEMANAS}`;

  const semanaAtualObj = CRONOGRAMA.find((c) => c.semana === SEMANA_INICIAL) || CRONOGRAMA[0];
  document.getElementById('box-semana-atual').innerHTML = `
    <strong>Semana ${semanaAtualObj.semana} (${fmtData(semanaAtualObj.data)}) — ${semanaAtualObj.disciplina}</strong>
    <p style="margin-top:.4rem;color:#4b5563;">${semanaAtualObj.topicoA} | ${semanaAtualObj.topicoB}</p>
  `;

  const grid = document.getElementById('cards-disciplinas-overview');
  grid.innerHTML = DISCIPLINAS.map((disc) => {
    const listasDisc = listasCache.filter((l) => l.disciplina === disc);
    const feitas = listasDisc.map((l) => melhorTentativa(l.id)).filter(Boolean);
    const totalAcertos = feitas.reduce((s, t) => s + t.acertos, 0);
    const totalQuestoes = feitas.reduce((s, t) => s + t.total_questoes, 0);
    const pct = totalQuestoes ? ((totalAcertos / totalQuestoes) * 100).toFixed(1) : '0.0';
    const semanasDisc = CRONOGRAMA.filter((c) => c.disciplina === disc).length;

    return `
      <div class="card">
        <h3>${disc}</h3>
        <div class="meta">
          Semanas no plano: <strong>${semanasDisc}</strong><br/>
          Listas feitas: <strong>${feitas.length}/${listasDisc.length}</strong><br/>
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

// ===== AULAS =====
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

function abrirTrilhaAula(aula) {
  document.getElementById('aulas-lista').classList.add('hidden');
  const box = document.getElementById('aula-trilha');
  box.classList.remove('hidden');

  const trilha = Array.isArray(aula.trilha) ? aula.trilha : [];
  box.innerHTML = `
    <div class="panel">
      <button class="btn-ghost" id="voltar-lista-aulas">← Voltar</button>
      <h2 class="section-title">Aula ${aula.numero} - ${fmtData(aula.data_aula)} · ${aula.titulo}</h2>
      ${trilha.map((etapa, i) => `
        <div class="trilha-step">
          <h4>${i + 1}. ${etapa.titulo}</h4>
          <p>${etapa.conteudo}</p>
        </div>
      `).join('')}
    </div>
  `;

  document.getElementById('voltar-lista-aulas').onclick = () => {
    box.classList.add('hidden');
    document.getElementById('aulas-lista').classList.remove('hidden');
  };
}

// ===== LISTAS =====
function abrirListasDisciplina(disc) {
  document.getElementById('listas-disciplinas').classList.add('hidden');
  document.getElementById('lista-execucao').classList.add('hidden');
  const box = document.getElementById('listas-tabela');
  box.classList.remove('hidden');

  const listas = listasCache.filter((l) => l.disciplina === disc);
  box.innerHTML = `
    <div class="panel">
      <button class="btn-ghost" id="voltar-listas-disc">← Disciplinas</button>
      <h2 class="section-title">Listas — ${disc}</h2>
      ${listas.length ? `
        <table class="table">
          <thead><tr><th>Lista</th><th>Acertos</th><th>%</th></tr></thead>
          <tbody>
            ${listas.map((l) => {
              const m = melhorTentativa(l.id);
              return `
                <tr>
                  <td><button class="link" data-lista-id="${l.id}">Lista de exercícios ${l.numero} - ${fmtData(l.data_lista)}</button></td>
                  <td>${m ? `${m.acertos}/${m.total_questoes}` : 'Não iniciada'}</td>
                  <td>${m ? `${Number(m.percentual).toFixed(1)}%` : 'Não iniciada'}</td>
                </tr>
              `;
            }).join('')}
          </tbody>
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

async function iniciarOuAbrirLista(lista) {
  const { data: questoes } = await supabase
    .from('questoes')
    .select('*')
    .eq('lista_id', lista.id)
    .order('ordem');

  const { data: tentativa } = await supabase
    .from('tentativas_lista')
    .insert([{ lista_id: lista.id, usuario: usuarioAtual, total_questoes: (questoes || []).length }])
    .select()
    .single();

  execState = {
    lista,
    questoes: questoes || [],
    tentativa,
    respostas: {},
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

  box.innerHTML = `
    <div class="exec-layout">
      <div class="panel">
        <div style="display:flex;justify-content:space-between;align-items:center;margin-bottom:.75rem;">
          <strong>Lista de exercícios ${execState.lista.numero} — Questão ${execState.indice + 1}/${execState.questoes.length}</strong>
          <button id="btn-finalizar-lista" class="btn-danger">Finalizar Lista</button>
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
            <button id="btn-refazer-q" class="btn-ghost">Refazer exercício</button>
          `}
          <button id="btn-voltar-q" class="btn-ghost" ${execState.indice === 0 ? 'disabled' : ''}>← Anterior</button>
          <button id="btn-avancar-q" class="btn-ghost" ${execState.indice === execState.questoes.length - 1 ? 'disabled' : ''}>Próxima →</button>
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
        <button id="btn-refazer-lista" class="btn-ghost" style="width:100%;margin-top:1rem;">Refazer lista</button>
      </aside>
    </div>
  `;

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
    btnRefazerQ.onclick = () => {
      delete execState.respostas[q.id];
      execState.mostrarResolucao = false;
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

  document.getElementById('btn-voltar-q').onclick = () => { execState.indice--; execState.mostrarResolucao = false; renderQuestaoAtual(); };
  document.getElementById('btn-avancar-q').onclick = () => { execState.indice++; execState.mostrarResolucao = false; renderQuestaoAtual(); };
  document.getElementById('btn-refazer-lista').onclick = () => iniciarOuAbrirLista(execState.lista);
  document.getElementById('btn-finalizar-lista').onclick = () => document.getElementById('modal-finalizar').classList.remove('hidden');

  box.querySelectorAll('[data-ir-q]').forEach((b) => {
    b.onclick = () => { execState.indice = Number(b.dataset.irQ); execState.mostrarResolucao = false; renderQuestaoAtual(); };
  });
}

// Modal Finalizar
document.getElementById('btn-cancelar-finalizar').onclick = () => document.getElementById('modal-finalizar').classList.add('hidden');
document.getElementById('btn-confirmar-finalizar').onclick = async () => {
  document.getElementById('modal-finalizar').classList.add('hidden');
  const total = execState.questoes.length;
  const acertos = execState.questoes.filter((q) => execState.respostas[q.id]?.correta).length;
  const pct = total ? ((acertos / total) * 100).toFixed(2) : 0;

  await supabase.from('tentativas_lista')
    .update({ status: 'finalizada', acertos, total_questoes: total, percentual: pct, finalizada_em: new Date().toISOString() })
    .eq('id', execState.tentativa.id);

  await carregarTudo();
  abrirListasDisciplina(execState.lista.disciplina);
};