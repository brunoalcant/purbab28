export const DATA_FUVEST = '2027-11-07';

export function dataLocalISO(date = new Date()) {
  const ano = date.getFullYear();
  const mes = String(date.getMonth() + 1).padStart(2, '0');
  const dia = String(date.getDate()).padStart(2, '0');
  return `${ano}-${mes}-${dia}`;
}

function addDiasISO(isoDate, dias) {
  const [y, m, d] = isoDate.split('-').map(Number);
  const dt = new Date(y, m - 1, d + dias);
  return dataLocalISO(dt);
}

const BASE_CRONOGRAMA = [
  { semana: 1, data: '2026-12-20', disciplina: 'Matemática', fase: 'Fase 1: Matemática', concluida: true, topicoA: 'M01 · Aritmética essencial', topicoB: 'M02 · Porcentagem, juros e matemática financeira' },
  { semana: 2, data: '2026-12-27', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M03 · Álgebra básica', topicoB: 'M04 · Funções: conceito, afim e quadrática' },
  { semana: 3, data: '2027-01-03', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M05 · Geometria plana I: triângulos e áreas', topicoB: 'M06 · Trigonometria no triângulo retângulo' },
  { semana: 4, data: '2027-01-10', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M07 · Progressões: PA e PG', topicoB: 'M08 · Funções exponencial e logarítmica' },
  { semana: 5, data: '2027-01-17', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M09 · Geometria plana II: círculo e polígonos', topicoB: 'M10 · Análise combinatória' },
  { semana: 6, data: '2027-01-24', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M11 · Probabilidade', topicoB: 'M12 · Estatística e leitura de dados' },
  { semana: 7, data: '2027-01-31', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M13 · Geometria espacial', topicoB: 'M14 · Geometria analítica' },
  { semana: 8, data: '2027-02-07', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M15 · Polinômios e números complexos', topicoB: 'M16 · Matrizes, determinantes e sistemas lineares' },
  { semana: 9, data: '2027-02-14', disciplina: 'Matemática', fase: 'Fase 1: Matemática', topicoA: 'M17 · Matemática aplicada e problemas contextualizados', topicoB: 'RM · Reforço: Revisão geral de Matemática' },
  { semana: 10, data: '2027-02-21', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F01 · Grandezas, unidades e vetores', topicoB: 'F02 · Cinemática escalar' },
  { semana: 11, data: '2027-02-28', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q01 · Matéria, substâncias e misturas', topicoB: 'Q02 · Atomística' },
  { semana: 12, data: '2027-03-07', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B01 · Química da vida', topicoB: 'B02 · Citologia' },
  { semana: 13, data: '2027-03-14', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F03 · Cinemática vetorial', topicoB: 'F04 · Dinâmica: Leis de Newton e atrito' },
  { semana: 14, data: '2027-03-21', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q03 · Tabela periódica e propriedades', topicoB: 'Q04 · Ligações químicas e geometria molecular' },
  { semana: 15, data: '2027-03-28', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B03 · Ecologia I', topicoB: 'B04 · Fisiologia humana I' },
  { semana: 16, data: '2027-04-04', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F05 · Trabalho, energia e potência', topicoB: 'RF1 · Reforço: Mecânica I' },
  { semana: 17, data: '2027-04-11', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q05 · Forças intermoleculares', topicoB: 'Q06 · Funções inorgânicas e reações' },
  { semana: 18, data: '2027-04-18', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B05 · Metabolismo energético', topicoB: 'RB1 · Reforço: Química da vida a metabolismo' },
  { semana: 19, data: '2027-04-25', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F06 · Quantidade de movimento e colisões', topicoB: 'F07 · Estática e hidrostática' },
  { semana: 20, data: '2027-05-02', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q07 · Química orgânica I', topicoB: 'RQ1 · Reforço: Matéria a orgânica I' },
  { semana: 21, data: '2027-05-09', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B06 · Ácidos nucleicos e síntese proteica', topicoB: 'B07 · Divisão celular e câncer' },
  { semana: 22, data: '2027-05-16', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F08 · Gravitação universal', topicoB: 'RF2 · Reforço: Qtd. de movimento a gravitação' },
  { semana: 23, data: '2027-05-23', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q08 · Mol, massa molar e estequiometria', topicoB: 'Q09 · Gases' },
  { semana: 24, data: '2027-05-30', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B08 · Genética mendeliana', topicoB: 'RB2 · Reforço: Ácidos nucleicos a genética' },
  { semana: 25, data: '2027-06-06', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F09 · Termologia e calorimetria', topicoB: 'F10 · Termodinâmica' },
  { semana: 26, data: '2027-06-13', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q10 · Soluções e propriedades coligativas', topicoB: 'Q11 · Termoquímica' },
  { semana: 27, data: '2027-06-20', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B09 · Genética pós-Mendel', topicoB: 'B10 · Biotecnologia e engenharia genética' },
  { semana: 28, data: '2027-06-27', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'RF3 · Reforço: Termologia e termodinâmica', topicoB: 'F11 · Ondas e acústica' },
  { semana: 29, data: '2027-07-04', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q12 · Cinética química', topicoB: 'RQ2 · Reforço: Mol a equilíbrio químico' },
  { semana: 30, data: '2027-07-11', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B11 · Evolução', topicoB: 'RB3 · Reforço: Genética pós-Mendel a evolução' },
  { semana: 31, data: '2027-07-18', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F12 · Óptica geométrica', topicoB: 'RF4 · Reforço: Ondas, acústica e óptica' },
  { semana: 32, data: '2027-07-25', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q13 · Equilíbrio químico', topicoB: 'Q14 · Equilíbrio iônico' },
  { semana: 33, data: '2027-08-01', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B12 · Sistemática e seres microscópicos', topicoB: 'B13 · Saúde, doenças e imunologia' },
  { semana: 34, data: '2027-08-08', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F13 · Eletrostática', topicoB: 'F14 · Eletrodinâmica' },
  { semana: 35, data: '2027-08-15', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q15 · Eletroquímica', topicoB: 'Q16 · Química orgânica II' },
  { semana: 36, data: '2027-08-22', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B14 · Fisiologia humana II', topicoB: 'RB4 · Reforço: Sistemática a fisiologia II' },
  { semana: 37, data: '2027-08-29', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'RF5 · Reforço: Eletrostática e eletrodinâmica', topicoB: 'F15 · Eletromagnetismo' },
  { semana: 38, data: '2027-09-05', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q17 · Reações orgânicas e bioquímica', topicoB: 'RQ3 · Reforço: pH a bioquímica' },
  { semana: 39, data: '2027-09-12', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B15 · Botânica', topicoB: 'B16 · Zoologia' },
  { semana: 40, data: '2027-09-19', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'F16 · Física moderna e astrofísica', topicoB: 'RF6 · Reforço: Eletromagnetismo e física moderna' },
  { semana: 41, data: '2027-09-26', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'Q18 · Radioatividade', topicoB: 'Q19 · Química ambiental e aplicada' },
  { semana: 42, data: '2027-10-03', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'B17 · Ecologia II', topicoB: 'RB5 · Reforço: Botânica a ecologia II' },
  { semana: 43, data: '2027-10-10', disciplina: 'Física', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'RF7 · Revisão integrada de Física I', topicoB: 'RF8 · Revisão integrada de Física II' },
  { semana: 44, data: '2027-10-17', disciplina: 'Química', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'RQ4 · Revisão integrada de Química I', topicoB: 'RQ5 · Revisão integrada de Química II' },
  { semana: 45, data: '2027-10-24', disciplina: 'Biologia', fase: 'Fase 2: Fís./Quím./Bio.', topicoA: 'RB6 · Revisão integrada de Biologia I', topicoB: 'RB7 · Revisão integrada de Biologia II' },
];

const INICIO_CRONOGRAMA = '2026-12-21'; // segunda-feira da semana 1

export const CRONOGRAMA = BASE_CRONOGRAMA.map((item) => {
  const data = addDiasISO(INICIO_CRONOGRAMA, 7 * (item.semana - 1));   // segunda
  const dataFim = addDiasISO(data, 6);                                 // domingo
  return { ...item, data, dataFim, dataEstudo: dataFim, concluida: Boolean(item.concluida) };
});

export function obterSemanaAtual(dataRef = new Date()) {
  const hoje = dataLocalISO(dataRef);
  return (
    CRONOGRAMA.find((s) => s.data <= hoje && hoje <= s.dataFim) ||
    CRONOGRAMA.find((s) => s.data > hoje) ||
    CRONOGRAMA[CRONOGRAMA.length - 1]
  );
}

export function contarSemanasDisciplina(disciplina, dataRef = new Date()) {
  const hoje = dataLocalISO(dataRef);
  const itens = CRONOGRAMA.filter((s) => s.disciplina === disciplina);
  const passadas = itens.filter((s) => s.data <= hoje).length;
  return {
    passadas,
    total: itens.length,
    texto: `${passadas}/${itens.length}`,
  };
}

export function filtrarCronograma({ disciplina = '', dataInicio = '', dataFim = '' } = {}) {
  return CRONOGRAMA.filter((s) => {
    if (disciplina && s.disciplina !== disciplina) return false;
    if (dataInicio && s.dataFim < dataInicio) return false;
    if (dataFim && s.data > dataFim) return false;
    return true;
  });
}
