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

console.log('OK: parser escolhe 60% do checkout e ignora 85% da gôndola; meta direta preservada.');
