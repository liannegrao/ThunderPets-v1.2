# ThunderPets

Plataforma de adoção de cães e gatos. O Angular fala com a PetsAPI (ASP.NET Core). A API persiste usuários, animais, adoções e depoimentos no MySQL, autentica com JWT e consulta raças na The Dog API e na The Cat API.

As fotos dos animais ficam no disco da API, em `%LOCALAPPDATA%/ThunderPets/Imagens`, e são servidas por `GET /api/Pets/imagens/{nome}`.

Este repositório é o frontend. A API fica em um projeto separado: `PetsAPI`.

## Stack

| Parte | Tecnologia |
| --- | --- |
| Interface | Angular 19, em `http://localhost:4200` |
| API | ASP.NET Core (`net10.0`), HTTPS `https://localhost:7032` e HTTP `http://localhost:5007` |
| Banco | MySQL, via Entity Framework Core |
| Autenticação | JWT (perfil no claim `role`, usuário no claim `sub`) |
| Raças | The Dog API e The Cat API |
| Fotos | Upload do doador para a pasta local da API |

Não altere essas portas locais.

## Papéis

- **Doador:** cadastra e atualiza os próprios animais. O cadastro nasce `pendente`.
- **Mediador:** aprova ou rejeita o cadastro do animal e, depois, a solicitação de adoção.
- **Adotante:** vê animais aprovados e pede adoção. O animal só sai da vitrine quando a adoção é aprovada.

Animal `pendente` ou `rejeitado` não aparece em `/adotar`. Animal aprovado e não adotado aparece como disponível. Raça vinda da The Dog API ou da The Cat API aparece como indisponível e não gera solicitação.

## Como executar

### 1. PetsAPI

Na pasta do projeto `PetsAPI`:

```powershell
dotnet run --launch-profile https
```

O perfil `https` sobe `https://localhost:7032` e `http://localhost:5007`. O Swagger abre só em Development.

Em Development a API lê user-secrets e mantém `http://localhost:4200` no CORS, mesmo que a lista de origens venha vazia. Em Production as origens saem só de `Cors:Origins`.

### 2. Angular

Na pasta deste repositório:

```powershell
npm install
npx ng serve
```

O `ng serve` usa `src/environments/environment.ts`. A origem da API em desenvolvimento é `https://localhost:7032/api`. Serviços, interceptor JWT e chamadas de pets, autenticação, adoção, depoimentos e raças usam esse único `apiUrl`.

Abra `http://localhost:4200`.

### 3. Build de produção

```powershell
npx ng build
```

O build de produção troca `environment.ts` por `src/environments/environment.production.ts`. Antes de publicar, substitua o token `__THUNDERPETS_API_URL__` pela origem real da API, sem barra no final. Exemplo de formato: `https://api.seudominio/api`.

Na API, publique com `ASPNETCORE_ENVIRONMENT=Production`. O arquivo `appsettings.Production.json` deixa as chaves vazias de propósito. Preencha pelas variáveis abaixo. A API não sobe se a connection string, a chave JWT, o issuer ou o audience estiverem vazios.

## Variáveis de ambiente

Use user-secrets em Development ou variáveis de ambiente em Production. Os nomes abaixo não trazem valores. Não grave esses valores em `appsettings.json`, no Angular ou neste README.

| Variável | Uso |
| --- | --- |
| `ConnectionStrings__ConexaoBanco` | MySQL |
| `Jwt__Chave` | Chave HMAC em Base64, com pelo menos 32 bytes |
| `Jwt__Issuer` | Emissor do token |
| `Jwt__Audience` | Audiência do token |
| `Jwt__ExpiracaoMinutos` | Opcional. Padrão: 60 |
| `Mediador__CodigoConvite` | Convite exigido no cadastro de mediador |
| `Mediador__EmailAutorizado` | E-mail autorizado a usar o convite |
| `Apis__DogApiKey` | Chave da The Dog API |
| `Apis__CatApiKey` | Chave da The Cat API |
| `Cors__Origins__0` | Primeira origem permitida em Production. Repita o índice para outras |

No user-secrets do `dotnet` os mesmos dados usam a forma aninhada, por exemplo `Jwt:Chave` e `Apis:DogApiKey`.

## Fluxos

O roteiro de apresentação, os filtros e a matriz do que foi testado estão em [docs/sprint-04.md](docs/sprint-04.md).

## Scripts antigos

`npm run dev`, `npm run api`, `npm run sync` e `npm run clean` apontam para uma API Node que não faz parte desta versão. Não use esses comandos. Eles não falam com a PetsAPI nem com o MySQL.
