const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');

const html = fs.readFileSync(path.join(__dirname, '..', 'index.html'), 'utf8');
const start = html.indexOf('    const MOP_GONDOLA = [');
const end = html.indexOf('    // ===== Importar MOP', start);
assert.ok(start >= 0 && end > start, 'Não foi possível localizar o parser MOP em index.html');

const parserSource = html.slice(start, end);
const createParser = new Function(`${parserSource}\nreturn mopInterpretar;`);
const mopInterpretar = createParser();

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

console.log('OK: casos sintético e real escolhem 60% do checkout; meta direta preservada.');
