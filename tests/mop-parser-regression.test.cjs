const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('    const MOP_GONDOLA = [');
const end = html.indexOf('    // ===== Importar MOP', start);
assert.ok(start >= 0 && end > start, 'Não foi possível localizar o parser MOP em index.html');

const parserSource = html.slice(start, end);
const parserFunctions = new Function(`${parserSource}\nreturn { mopInterpretar, mopCompletarMetasIncompletas, mopDeveRelerMetas, mopCheckoutRecorteInfo, mopCheckoutRecorteValor, mopParametrosReconhecimento };`)();
const { mopInterpretar, mopCompletarMetasIncompletas, mopDeveRelerMetas, mopCheckoutRecorteInfo, mopCheckoutRecorteValor, mopParametrosReconhecimento } = parserFunctions;

const gondolaStart = html.indexOf('    const MOP_GONDOLA = [');
const gondolaEnd = html.indexOf('    const MOP_CADASTRO = [', gondolaStart);
const gondolaSource = html.slice(gondolaStart, gondolaEnd);
const MOP_GONDOLA = new Function(`${gondolaSource}\nreturn MOP_GONDOLA;`)();

const estruturaStart = html.indexOf('    const estrutura = {');
const estruturaEnd = html.indexOf('    const icones = {', estruturaStart);
const estrutura = new Function(`${html.slice(estruturaStart, estruturaEnd)}\nreturn estrutura;`)();
const objetivoStart = html.indexOf('    function mopPerguntaObjetivo(');
const objetivoEnd = html.indexOf('\n    async function mopAplicar()', objetivoStart);
const objetivoFnSource = html.slice(objetivoStart, objetivoEnd);
const mopPerguntaObjetivo = new Function('estrutura', 'ehKbd', `${objetivoFnSource}\nreturn mopPerguntaObjetivo;`)(estrutura, () => false);

function word(t, x, y = 500, c = 97) {
  return { t, x0: x, x1: x + String(t).length * 8, y0: y, y1: y + 12, c };
}

// Os limites do critério do checkout e o 85% da gôndola compartilham a mesma linha OCR.
const words = [
  word('Checkout', 800, 30),
  word('Gôndola', 1180, 30),
  word('OBJ:', 730),
  word('Penetração', 750),
  word('Maior', 835),
  word('ou', 875),
  word('igual', 895),
  word('60%', 935),
  word('8', 980),
  word('pts', 995),
  word('55-59,9%', 1030),
  word('6', 1100),
  word('pts', 1115),
  word('54,9%', 1135),
  word('4', 1170),
  word('85%', 1340),
];

const rangeResult = mopInterpretar(words, 1600).objPenetracao;
assert.equal(rangeResult?.v, 60, `Esperado 60% no checkout; recebido ${JSON.stringify(rangeResult)}`);

// Caixas aproximadas do OCR no MOP real: o título Gôndola não foi reconhecido,
// e os 85% de Gillette Feminina ficaram alinhados com a linha de Penetração.
const realMopWords = [
  word('Gillette', 1115, 229), word('Masculina', 1170, 229), word('85%', 1342, 229),
  word('Gillette', 1115, 252), word('Feminina', 1170, 253), word('85%', 1342, 252),
  word('Penetração', 740, 257), word('CKO:', 836, 258), word('maior', 881, 257),
  word('ou', 933, 261), word('igual', 959, 257), word('60%', 1002, 258), word('8pts', 1053, 258),
];
const realMopResult = mopInterpretar(realMopWords, 1600).objPenetracao;
assert.equal(realMopResult?.v, 60, `No MOP real, esperado 60% no checkout; recebido ${JSON.stringify(realMopResult)}`);

// O caminho de leitura direta da meta também deve continuar funcionando.
const directResult = mopInterpretar([
  word('Checkout', 800, 30),
  word('Gôndola', 1180, 30),
  word('50%', 850),
  word('DE', 900),
  word('Penetração', 930),
  word('85%', 1340),
], 1600).objPenetracao;
assert.equal(directResult?.v, 50, `Esperado 50% na leitura direta; recebido ${JSON.stringify(directResult)}`);

// Neste MOP real, a leitura completa confunde o 7 com "y"; o recorte deve localizar a célula e aceitar a leitura isolada confiável.
const checkoutWords = [word('Nº', 7, 505), word('Checkouts', 49, 505), word('y', 482, 505, 0)];
const checkoutRecorte = mopCheckoutRecorteInfo(checkoutWords, 1600);
assert.equal(checkoutRecorte?.x0, 482, 'O recorte deve localizar o bloco numérico à direita do rótulo Nº Checkouts.');
assert.equal(checkoutRecorte?.y0, 505, 'O recorte deve seguir a linha do rótulo Nº Checkouts.');
// A leitura recortada deixa o worker com whitelist numérica; a próxima imagem deve voltar a aceitar texto.
assert.deepEqual(mopParametrosReconhecimento('11'), {
  tessedit_pageseg_mode: '11', preserve_interword_spaces: '1', user_defined_dpi: '200', tessedit_char_whitelist: '',
}, 'Cada nova leitura PSM 11 deve limpar a whitelist numérica persistente do worker.');
assert.deepEqual(mopParametrosReconhecimento('6'), {
  tessedit_pageseg_mode: '6', preserve_interword_spaces: '1', user_defined_dpi: '200', tessedit_char_whitelist: '',
}, 'A leitura complementar PSM 6 também deve aceitar texto após a releitura numérica.');
assert.equal(mopCheckoutRecorteValor('7\n', 96.9)?.v, 7,
  'A leitura isolada confiável deve recuperar Nº Checkouts = 7.');
assert.equal(mopCheckoutRecorteValor('27\n', 96)?.v, 27,
  'A leitura isolada deve preservar valores com mais de um dígito.');
assert.equal(mopCheckoutRecorteValor('5\n', 35.8), null,
  'Uma leitura isolada de baixa confiança não deve substituir o valor do cadastro.');

const gondolaWords = [];
const gondolaRows = [
  [['Pampers'], 42], [['Always'], 17], [['Desodorantes', 'masculinos'], 17],
  [['Desodorantes', 'femininos'], 13], [['Cabelos'], 21],
  [['Oral-B', 'Escovas'], 45], [['Oral-B', 'Cremes'], 20],
  [['Gillette', 'Masculina'], 68], [['Gillette', 'Feminina'], 85],
];
gondolaRows.forEach(([rotulo, valor], i) => {
  let x = 1100;
  rotulo.forEach(t => { gondolaWords.push(word(t, x, 100 + i * 22)); x += t.length * 8 + 4; });
  gondolaWords.push(word(`${valor}%`, 1310, 100 + i * 22));
});
const gondolaResult = mopInterpretar(gondolaWords, 1600).gondola;
assert.equal(gondolaResult.despmasc?.v, 17, `Esperado 17% em Desodorantes masculinos; recebido ${JSON.stringify(gondolaResult.despmasc)}`);
assert.equal(gondolaResult.gilmasc?.v, 68, `Esperado 68% em Gillette Masculina; recebido ${JSON.stringify(gondolaResult.gilmasc)}`);

// No MOP Rossinewmop, a primeira passada reconheceu o rótulo mas omitiu 8%; PSM 6 recupera o valor.
const fallbackRows = [
  [['Pampers'], 35], [['Always'], 20], [['Desodorantes', 'masculinos'], 8],
  [['Desodorantes', 'femininos'], 4], [['Cabelos'], 18], [['Oral-B', 'Escovas'], 28],
  [['Oral-B', 'Cremes'], 14], [['Gillette', 'Masculina'], 85],
  [['Gillette', 'Feminina'], 85], [['Downy'], 35],
];
const primeiraLeitura = [], segundaLeitura = [];
fallbackRows.forEach(([rotulo, valor], i) => {
  let x = 1100;
  rotulo.forEach(t => {
    primeiraLeitura.push(word(t, x, 100 + i * 22));
    segundaLeitura.push(word(t, x, 100 + i * 22));
    x += t.length * 8 + 4;
  });
  if (i !== 2) primeiraLeitura.push(word(`${valor}%`, 1310, 100 + i * 22));
  segundaLeitura.push(word(`${valor}%`, 1310, 100 + i * 22));
});
const resultadoPrimeiraLeitura = mopInterpretar(primeiraLeitura, 1600);
const resultadoSegundaLeitura = mopInterpretar(segundaLeitura, 1600);
assert.equal(resultadoPrimeiraLeitura.gondola.despmasc, undefined,
  'A regressão deve reproduzir a ausência de 8% na primeira passada OCR.');
assert.equal(mopDeveRelerMetas('11', resultadoPrimeiraLeitura), true,
  'A ausência de qualquer meta deve acionar a segunda leitura em imagens grandes.');
assert.equal(mopDeveRelerMetas('6', resultadoPrimeiraLeitura), false,
  'A segunda leitura não deve ser repetida quando o modo inicial já era PSM 6.');
resultadoSegundaLeitura.gondola.always.v = 99;
mopCompletarMetasIncompletas(resultadoPrimeiraLeitura, resultadoSegundaLeitura);
assert.equal(resultadoPrimeiraLeitura.gondola.despmasc?.v, 8,
  'O fallback deve recuperar o 8% de Desodorantes masculinos.');
assert.equal(resultadoPrimeiraLeitura.gondola.always?.v, 20,
  'O fallback não deve substituir valores já reconhecidos na primeira passada.');
assert.equal(resultadoPrimeiraLeitura.achou, 10,
  'A contagem deve incluir o objetivo recuperado pelo fallback.');
assert.equal(mopDeveRelerMetas('11', resultadoPrimeiraLeitura), false,
  'Não deve haver nova leitura quando todas as metas foram completadas.');

// Desodorantes masculinos e Gillette Masculina coexistem no mesmo MOP,
// mas Gillette Masculina pertence a outra categoria e não deve substituir a meta nomeada.
const categoriaMasc = '9 - Old Spice e Gillette';
const mascDeo = MOP_GONDOLA.find(g => g.id === 'despmasc');
const gilletteMasc = MOP_GONDOLA.find(g => g.id === 'gilmasc');
assert.equal(mascDeo.pre, 'DESODORANTES MASCULINOS - ');
assert.equal(mopPerguntaObjetivo(categoriaMasc, mascDeo.pre)?.q,
  'QUAL É O OBJETIVO DE GÔNDOLA? (% MOP)');
assert.equal(mopPerguntaObjetivo(categoriaMasc, mascDeo.pre)?.q,
  estrutura[categoriaMasc][0].q);
assert.equal(estrutura[categoriaMasc][0].rotulo,
  'DESODORANTES MASCULINOS - QUAL É O OBJETIVO DE GÔNDOLA? (% MOP)');
assert.equal(mopPerguntaObjetivo(gilletteMasc.cat, gilletteMasc.pre)?.q,
  estrutura['1 - Gillette'][0].q);
assert.equal(estrutura[categoriaMasc][0].q, 'QUAL É O OBJETIVO DE GÔNDOLA? (% MOP)',
  'A chave antiga deve continuar para preservar visitas salvas antes da atualização.');

console.log('OK: Nº Checkouts (7), checkout, leitura direta e metas de Desodorantes masculinos (17%) e Gillette Masculina (68%).');
