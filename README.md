# Testes de performance com k6 | E-commerce

**Carolina Araújo** · Trabalho de conclusão de disciplina · 13/12/2026

Avaliei cinco rotas da [API de eCommerce do laboratório](https://github.com/tiagotaq/ecommerce_performance_lab_api) com dois modelos de carga. Para cada rota, o objetivo de nível de serviço (SLO) era manter a duração média em até **400 ms** e a taxa de erros da aplicação em até **1%**.

**Duas rotas ultrapassaram o limite de duração.** A listagem levou em média 786,36 ms e a busca levou cerca de 1,95 s. Todas as chamadas dessas duas rotas retornaram HTTP 200.

## Resultados da execução local

Windows, Node.js 24.16.0, npm 11.13.0 e k6 2.4.0. A execução começou às 20h05min18s e durou 57,2 segundos.

| Rota | Chamadas | Média | P95 | HTTP 5xx | Avaliação da média |
|---|---:|---:|---:|---:|---|
| POST /auth/login | 1 | 104,96 ms | 104,96 ms | 0% | Dentro do limite |
| POST /auth/register | 23 | 64,56 ms | 86,42 ms | 0% | Dentro do limite |
| GET /auth/me | 23 | 2,96 ms | 4,05 ms | 0% | Dentro do limite |
| GET /products | 1.126 | **786,36 ms** | 814,17 ms | 0% | **Acima do limite** |
| GET /search/products | 1.125 | **1,95 s** | 2,01 s | 0% | **Acima do limite** |

O P95 indica o tempo em que 95% das respostas foram concluídas. O critério de aprovação usa a média. O login ocorreu apenas uma vez na preparação, portanto essa amostra não permite avaliar seu desempenho sob carga contínua.

Das 2.298 requisições, nenhuma apresentou falha HTTP. As 2.321 verificações passaram, pois cada cadastro também teve o e-mail validado. Foram concluídas 2.274 iterações, sem interrupções ou descartes.

### Evidências do bônus

- [Dashboard HTML da execução](evidencias/minha-execucao.html) — baixe o arquivo e abra no navegador.
- [Relatório em PDF com as requisições e métricas](evidencias/Bonus_Carolina_Araujo_K6.pdf)

A listagem usou `GET /products?page=1&limit=10`. A busca alternou os termos `notebook`, `mouse` e `teclado`, por exemplo `GET /search/products?q=notebook`. A média de busca reúne os três termos. As conclusões se limitam à carga e ao ambiente desta rodada.

## Como reproduzir no Windows

Instale Git, Node.js 18 ou superior com npm e k6. Baixe ou clone este projeto. Abra dois terminais PowerShell na pasta que contém este README. Execute apenas contra a API local.

### Terminal 1 — iniciar a API

Na primeira execução, baixe a API em uma pasta ao lado do projeto e instale as dependências.

```powershell
git clone https://github.com/tiagotaq/ecommerce_performance_lab_api.git ../api-lab
Set-Location ../api-lab
npm.cmd ci
npm.cmd start
```

Mantenha esse terminal aberto. Confira se [o status da API](http://localhost:3000/status) retorna `"status":"ok"`. A API usa dados em memória. Para repetir a rodada com os dados iniciais, interrompa o servidor com Ctrl+C e rode `npm.cmd start` novamente na pasta da API. Evite outras chamadas durante a medição.

### Terminal 2 — executar o teste e gerar outro relatório

```powershell
$env:K6_WEB_DASHBOARD="true"
$env:K6_WEB_DASHBOARD_PERIOD="1s"
$env:K6_WEB_DASHBOARD_EXPORT="nova-execucao.html"
k6 run test/k6/main.js
```

Aguarde cerca de um minuto. Quando o PowerShell estiver disponível, execute `Start-Process .\nova-execucao.html`. O novo arquivo fica na raiz do projeto e preserva o HTML entregue em `evidencias`.

Para um ensaio leve, use `k6 run -e TAXA=5 test/k6/main.js`. A medição documentada usou o padrão de 75. Se a API estiver em outra porta local, use, por exemplo, `k6 run -e BASE_URL=http://localhost:3001 test/k6/main.js`.

### Como interpretar o resultado

Um check pode confirmar HTTP 200 mesmo quando a resposta demora. Os thresholds avaliam os limites da rodada. Nesta execução, o k6 concluiu os dois cenários e sinalizou falhas em `produtos_ms` e `busca_ms`. Confira também `respostas_nao_classificadas` e `dropped_iterations`. Se algum contador for maior que zero, investigue a validade das requisições e a capacidade de gerar a carga antes de interpretar o resultado.

## Onde os 13 conceitos foram aplicados

Os arquivos estão em [test/k6](test/k6). O cenário `clientes` simula um operador que cadastra clientes e consulta o próprio perfil. O cenário `catalogo` alterna consultas públicas.

| Conceito | Aplicação no código |
|---|---|
| 1. Ramp-up e ramp-down | Em `main.js`, `options.scenarios.clientes.stages` sobe de 0 a 3 usuários virtuais em 5 s, mantém 3 por 10 s e reduz a 0 em 5 s. |
| 2. Think time | Em `main.js`, `cliente()` usa `sleep(1)` após o cadastro e após consultar o perfil para simular pausas do operador. |
| 3. Checks | Em `api.js`, `chamar()` compara o status recebido com o esperado, 200 ou 201. Em `main.js`, o cadastro também compara o e-mail retornado com o enviado. |
| 4. Thresholds | Em `api.js`, `limites` exige `avg<=400` e `rate<=0.01` por rota, pelo menos 99% de checks aprovados, zero respostas não classificadas e zero iterações descartadas. Em `main.js`, `options.thresholds` aplica as regras. |
| 5. Geração dinâmica de dados | Em `main.js`, `cliente()` forma o e-mail com o identificador da rodada, composto de horário e sufixo aleatório, e `exec.scenario.iterationInTest`, índice único no cenário. |
| 6. Reaproveitamento de resposta | Em `main.js`, o token de `POST /auth/login` é usado em `GET /auth/me`. Em `api.js`, `chamar()` monta o cabeçalho Authorization com Bearer. |
| 7. Variáveis de ambiente | Em `api.js`, `__ENV.BASE_URL` define o endereço local. Em `main.js`, `__ENV.TAXA` define a taxa do catálogo. Os padrões são localhost na porta 3000 e 75 iterações/s. |
| 8. Data Driven Test com SharedArray | Em `main.js`, `SharedArray` carrega `buscas.json` com `open()` e `JSON.parse()`. A função `consultar()` alterna os termos pelo índice e codifica o parâmetro `q`. |
| 9. Setup | Em `main.js`, `setup()` executa uma vez antes da carga, valida o login e fornece o token e o identificador da rodada aos usuários virtuais. |
| 10. Métricas customizadas | Em `api.js`, `Trend` mede a duração em ms, `Rate` mede a proporção de HTTP 5xx e `Counter` conta chamadas por rota. Respostas inesperadas como 4xx e falhas de conexão são contabilizadas separadamente e ficam fora do cálculo do SLO. |
| 11. Modelo fechado | Em `main.js`, `clientes` usa `ramping-vus`. Cada usuário inicia outra iteração quando conclui a anterior. A duração da jornada influencia o volume executado. |
| 12. Modelo aberto | Em `main.js`, `catalogo` usa `constant-arrival-rate` do segundo 25 ao 55. São 75 inícios/s no total, com uma chamada por iteração, 130 usuários pré-alocados e máximo de 200 no cenário. |
| 13. Modularização | [main.js](test/k6/main.js) coordena cenários e jornadas. [api.js](test/k6/api.js) centraliza HTTP, validações e métricas. [buscas.json](test/k6/buscas.json) contém os termos de pesquisa. |
