// Origem local da PetsAPI, perfil https de launchSettings.json,
// sem barra no final. O ng serve de desenvolvimento usa o mesmo
// endereço em environment.ts.
// No Render, scripts/use-render-api-url.cjs troca este valor pela
// variável THUNDERPETS_API_URL antes do build.
// Exemplo de formato publicado: https://api.seudominio/api
// Não coloque senhas, chaves ou tokens neste arquivo.
export const environment = {
  production: true,
  apiUrl: 'https://petsapi-wt0w.onrender.com/api'
};
