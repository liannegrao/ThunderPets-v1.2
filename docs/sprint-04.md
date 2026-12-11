# Sprint 04 — fluxos, roteiro e testes

Este documento descreve o comportamento atual da ThunderPets. A matriz no final registra só o que foi executado nesta sprint.

## Cadastro

1. O doador entra e abre `/cadastrar-pet`.
2. Informa nome, espécie, raça, idade, porte, energia, temperamento, descrição, foto e localização.
3. A foto vai em `POST /api/Pets/upload` (campo `foto`, JPG, PNG ou WEBP, até 5 MB).
4. O cadastro vai em `POST /api/Pets`. O doador sai do JWT. O cliente não envia status.
5. A API grava o animal como `pendente` e `adotado = false`.
6. Animal pendente não aparece em `/adotar` nem no painel do adotante.

Trocar só a foto, pelo `PUT /api/Pets/{id}`, mantém o status e não desfaz uma adoção já concluída. Qualquer outro campo de um animal ainda não adotado volta o cadastro para `pendente`. Animal já adotado recusa edição que não seja só a foto.

## Aprovação

1. O mediador abre `http://localhost:4200/painel-mediador`.
2. Aprova ou rejeita o animal em `PATCH /api/Pets/{id}/avaliar`.
3. `aprovado` e não adotado passa a aparecer como disponível.
4. `rejeitado` continua fora da vitrine.

Esta sprint parou antes dessa aprovação. O animal que espera o mediador está na matriz de testes.

## Filtros

Em `/adotar` e no painel do adotante os três filtros valem ao mesmo tempo: espécie, porte e energia.

- Pets do MySQL: só entram animais não adotados com status `aprovado` ou `disponivel`.
- Raças da The Dog API e da The Cat API: o porte só conta quando o peso cabe inteiro em uma faixa (até 10 kg, acima de 10 até 25 kg, acima de 25 kg). A energia só conta quando o temperamento confirma calmo ou alta energia. Faixa de peso ambígua, peso ausente ou temperamento sem esse sinal ficam de fora. O sistema não inventa energia moderada nem um porte.
- Se nada sobra no catálogo externo, a tela diz que nenhum animal corresponde a todos os filtros ao mesmo tempo e que raças sem peso ou energia confirmados não aparecem como correspondência.

## Adoção

1. O adotante pede adoção de um animal disponível.
2. A solicitação nasce pendente.
3. O mediador aprova ou rejeita.
4. Aprovada: o animal fica adotado e sai da vitrine. As outras solicitações daquele animal não seguem em aberto.
5. Rejeitada: o animal continua disponível se ainda estiver aprovado e não adotado.

Este ciclo não foi executado para o animal novo. Não marque a adoção nem o status `adotado` como feitos nesta sprint.

## Disponível e indisponível

| Origem | Quando aparece | Adoção |
| --- | --- | --- |
| MySQL, aprovado ou disponível, não adotado | Badge Disponível | O adotante pode solicitar |
| MySQL pendente, rejeitado ou já adotado | Fora da vitrine pública | Não |
| The Dog API ou The Cat API | Badge Indisponível | Botão desabilitado. Não cria solicitação |

## Roteiro de apresentação

1. Abra `http://localhost:4200/adotar`.
2. Mostre que a vitrine pública lista animais aprovados e não adotados. Nesta base, Thor Filtro Teste (id 1) já está adotado, então não aparece como disponível. A foto dele foi trocada e pode ser vista no painel do doador.
3. Mostre as raças externas com Indisponível e o botão de adoção desabilitado.
4. Aplique espécie, porte e energia juntos. Exemplo que ainda encontra raça: cachorro, pequeno e alta energia.
5. Aplique um trio sem correspondência. Exemplo executado: cachorro, grande e alta energia. Leia a mensagem do catálogo externo.
6. Entre como doador e mostre Nina Adocao Teste aguardando aprovação, com a fotografia carregada.
7. Pare. Entre como mediador em `http://localhost:4200/painel-mediador` e aprove o pet 3, Nina Adocao Teste.
8. Só depois disso: o adotante solicita a adoção e o mediador avalia o pedido. Esses dois passos não foram feitos.

## Matriz do que foi executado

| Verificação | Resultado | Evidência |
| --- | --- | --- |
| Login do doador na API e upload da foto do Thor | Passou | HTTP 200. Mensagem de imagem enviada. Papel doador |
| Atualização só da `foto_url` do pet 1 | Passou | `PUT /api/Pets/1` HTTP 200. Status continuou `adotado`. `adotado` continuou verdadeiro |
| Leitura da foto do Thor | Passou | `GET` da URL retornada HTTP 200, `Content-Type: image/jpeg`, 83281 bytes, assinatura JPEG. No painel do doador a imagem carregou (700 px de largura) e não é o logotipo |
| Segundo animal com outra fotografia | Passou | `POST /api/Pets` HTTP 201. Id 3, nome Nina Adocao Teste, status `pendente`, `adotado` falso. `GET` da foto HTTP 200, JPEG, 2684521 bytes. No painel: "AGUARDANDO APROVAÇÃO" |
| Thor disponível em `/adotar` e no painel do adotante | Não se aplica | O pet 1 já estava `adotado` antes da troca da foto. `GET /api/Pets/disponiveis` HTTP 200 com lista vazia. A tela diz "Ainda não há pets cadastrados para adoção." A solicitação antiga do Thor aparece como Aprovada, não como animal disponível |
| Raças externas indisponíveis | Passou | `/adotar` e o painel do adotante mostraram dezenas de raças com badge Indisponível e botão desabilitado. As fotos vieram da The Dog API e da The Cat API |
| Filtros espécie + porte + energia ao mesmo tempo | Passou | Cachorro + pequeno + alta energia deixou Lancashire Heeler e Shih Tzu, os dois Indisponível |
| Mensagem de catálogo externo vazio | Passou | Cachorro + grande + alta energia zerou os cards e mostrou o texto novo |
| Login pelo site | Passou | Adotante entrou e caiu em `/painel-adotante` como Lian Adotante Teste. Doador entrou e caiu em `/meu-painel` como Lian Doador Flow |
| Console e API durante esses fluxos | Passou, com ressalva | The Dog API e The Cat API responderam HTTP 200. O log da PetsAPI não registrou exceção. O `ng build` concluiu com avisos de orçamento, sem erro |
| Build Angular | Passou | `npx ng build`, exit 0. O bundle de produção contém `__THUNDERPETS_API_URL__` e não contém `https://localhost:7032/api` |
| Build e subida da PetsAPI | Passou | `dotnet build`, 0 erros. Host reiniciado com `dotnet run --launch-profile https --no-build`. `https://localhost:7032/api/Pets/disponiveis` HTTP 200. `http://localhost:5007` respondeu 307, o redirecionamento HTTPS já existente |
| Aprovação do mediador, pedido de adoção e checagem dos três painéis depois disso | Não feito | Depende do usuário aprovar o pet 3 |

## O que falta para fechar a adoção

O mediador precisa aprovar **Nina Adocao Teste, pet 3**, em `http://localhost:4200/painel-mediador`.

Depois disso ainda faltam a solicitação do adotante e a segunda aprovação. Não trate esse ciclo como concluído.
