const fs = require('fs');
const path = require('path');

const bruto = process.env.THUNDERPETS_API_URL;

if (!bruto || !bruto.trim()) {
  console.error(
    'Defina THUNDERPETS_API_URL com a origem da API, sem barra no final.'
  );
  console.error('Formato: https://nome-do-servico.onrender.com/api');
  process.exit(1);
}

const url = bruto.trim().replace(/\/+$/, '');

if (!/^https:\/\/[^/\s]+(\/[^/\s]+)*$/i.test(url) || url.includes('@')) {
  console.error('THUNDERPETS_API_URL deve ser uma URL https sem usuário ou senha.');
  process.exit(1);
}

const arquivo = path.join(
  __dirname,
  '..',
  'src',
  'environments',
  'environment.production.ts'
);

const texto = fs.readFileSync(arquivo, 'utf8');
const atual = texto.match(/apiUrl:\s*'([^']*)'/);

if (!atual) {
  console.error('apiUrl não encontrado em environment.production.ts.');
  process.exit(1);
}

if (atual[1] === url) {
  console.log('URL de produção já aplicada em environment.production.ts.');
  process.exit(0);
}

fs.writeFileSync(
  arquivo,
  texto.replace(atual[0], `apiUrl: '${url}'`)
);
console.log('URL de produção aplicada em environment.production.ts.');
