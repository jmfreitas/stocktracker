# Radar de Liquidações · S&P 500 e Nasdaq 100

Duas páginas estáticas (GitHub Pages):

- `index.html` — **Radar de liquidações**: patamares de preço, VIX e calendário de risco.
- `oportunidades.html` — **Oportunidades**: ações do S&P 500 e Nasdaq 100 ordenadas pelo potencial face ao preço-alvo médio dos analistas, com filtros de qualidade.

## Radar de liquidações

- **Indicador de risco (0–100)** de vendas forçadas, calculado a partir da tendência, do drawdown, do VIX, da curva do VIX, da última sessão e dos eventos próximos.
- **Gráfico** de 1 ano com as médias de 50 e 200 sessões e os patamares desenhados.
- **Escada de patamares**: máximo de 52 semanas, médias, mínimos de 20/60/250 sessões e números redondos, com a distância em % e em "dias típicos".
- **VIX e VIX3M**: regime de volatilidade e curva invertida.
- **Calendário de 60 dias**: vencimento de opções, triple witching, Fed, CPI, fim de mês e de trimestre, sessões curtas e feriados da NYSE.

## Oportunidades

- Tabela ordenável: preço, alvo médio, **potencial**, número de analistas, consenso (1 = compra forte … 5 = venda), queda desde o máximo de 52 semanas, P/L futuro, FCF yield, dívida líquida/EBITDA, **revisão do EPS esperado nos últimos 90 dias**, crescimento das receitas e capitalização.
- Filtros: índice, setor, consenso, mínimo de analistas (10 por omissão), capitalização e pesquisa.
- **Sinais de alerta**, escondidos por omissão: FCF negativo, revisões a descer mais de 5%, lucros a cair mais de 20%, dívida líquida acima de 4× o EBITDA, alvos muito dispersos.
- Gráfico do potencial mediano por setor, para veres para onde a rotação empurrou os preços.

### O que mudou (histórico em Oportunidades)

- Cada vez que `fetch_fundamentals.py` corre, guarda uma fotografia em `data/snapshots/AAAA-MM-DD.json` (uma por dia, as últimas 60).
- A página compara os dados atuais com a fotografia escolhida em "Comparar com". Mostra as ações que **entraram** e **saíram** da lista com os filtros atuais, e porquê. Mostra também as maiores **subidas** e **descidas** de preço, os **preços-alvo revistos** e as mudanças de **consenso**.
- Na tabela há as colunas **Δ preço**, **Δ alvo** e **Δ posição** (subida ou descida no ranking por potencial), e a etiqueta **Novo**.

## Bolsa portuguesa

- Todas as páginas têm um seletor **EUA | Portugal** no topo. A escolha fica guardada no navegador (também funciona com `?m=pt` no endereço).
- **Radar:** PSI e Euro Stoxx 50. O calendário tem as decisões do BCE, a inflação da zona euro (IHPC), os feriados da Euronext Lisboa e as sessões curtas de 24 e 31 de dezembro. Como não há um índice de volatilidade português gratuito, usa-se o VIX como referência global.
- **Oportunidades:** as 16 empresas do PSI. Os filtros por omissão são mais largos (mínimo de 3 analistas e capitalização qualquer), porque há menos analistas a cobrir cada empresa.
- **Simulação:** cada ordem guarda o mercado e a moeda. A página mostra as posições do mercado escolhido, em euros ou em dólares.
- **Dados:** os mesmos scripts geram `data/pt/` (`market.json`, `fundamentals.json`, `history.json`, `snapshots/`). Se a parte portuguesa falhar, a parte americana não é afetada.
- **Composição do PSI:** está em `scripts/fetch_fundamentals.py` (`PT_DEFAULT`). Para mudar sem mexer no código, cria `data/pt/tickers.txt` com linhas `TICKER.LS;Nome;Setor`. O PSI é revisto em março (revisão anual) e trimestralmente em junho, setembro e dezembro.
- **Datas do BCE e do IHPC:** estão em `FIXED_EVENTS_PT` no `index.html`. As decisões do BCE de 2027 estão todas incluídas. Do IHPC só estava publicada a estimativa de janeiro de 2027: acrescentar as restantes quando o Eurostat as publicar.

## Simulação

- Em **Oportunidades**, o botão **Simular** ao lado de cada ação abre uma ordem de compra virtual. Escolhes a data de entrada, o preço (preenchido com o último preço) e o número de ações ou o montante. O custo total aparece sem taxas.
- A página **Simulação** (`simulacao.html`) mostra o total investido, o valor atual e o resultado. Tem um gráfico da carteira e um cartão por posição, com a evolução do valor desde a entrada.
- Os preços vêm de `data/history.json`: cada vez que `fetch_fundamentals.py` corre, acrescenta uma coluna com o preço de todas as ações. Quanto mais vezes correr, mais pontos tem o gráfico.
- **Onde ficam as ordens:** por omissão, só no navegador. Em "Guardar e sincronizar" podes ligar ao GitHub com um token *fine-grained*, com acesso só a este repositório e permissão *Contents: Read and write*. As ordens passam a ser gravadas em `data/simulacoes.json` e ficam iguais no telemóvel e no PC.
- Como a página grava no repositório, faz sempre `git pull` antes de correres os scripts no teu computador.

## Conflitos nos dados depois de um `git pull`

Se correres os scripts no PC e a Action correr antes de fazeres pull, o `git pull` dá conflito nos ficheiros de `data/`. Resolve-se assim:

```
python scripts/merge_data.py
git commit --no-edit
git push
```

O script junta os dois lados: o histórico fica com as datas de ambos e os fundamentais ficam com a versão mais recente. Para evitar o problema, faz `git pull` **antes** de correres os scripts no PC.

## App instalável (PWA)

- O site pode ser instalado como app no telemóvel e no PC. No Chrome, Edge ou Android, usa o botão **⤓ Instalar app** na barra de navegação ou o ícone de instalação na barra de endereço. No iPhone ou iPad, abre no Safari e escolhe **Partilhar → Adicionar ao ecrã principal**.
- Abre sem rede, com os últimos dados que viste (`sw.js`). Com rede, tudo vem sempre do servidor, sem passar pela cache do navegador.
- **Atualizações automáticas:** a app verifica se há versão nova quando a abres, quando voltas a ela e a cada 30 minutos. Se houver, recarrega sozinha e avisa "App atualizada para a versão…". Se estiveres a preencher uma simulação, pergunta antes de recarregar.
- **Versão:** aparece no fundo de cada página, com o link "Verificar atualizações".
- **Ao publicar alterações ao código, sobe a versão em `js/version.js`** (ex.: `2026.12.20-2`). É o único sítio a mudar: é isso que faz as apps instaladas atualizarem. Os dados (`data/`) não precisam disto, porque vêm sempre da rede.
- Ficheiros: `manifest.json`, `sw.js`, `js/pwa.js`, `js/version.js` e a pasta `icons/`.

## Dados

Os dados são atualizados automaticamente todos os dias úteis por uma GitHub Action. Não é preciso servidor nem chaves de API.

## Instalar (5 minutos)


1. Cria um repositório novo no GitHub (ex.: `radar-liquidacoes`), público, ou privado se tiveres um plano pago com Pages.
2. Carrega todos os ficheiros desta pasta, incluindo a pasta `.github` e o ficheiro `.nojekyll`.
   No site do GitHub: **Add file → Upload files** e arrasta o conteúdo descompactado.
3. **Settings → Actions → General → Workflow permissions**: escolhe **Read and write permissions** e grava.
4. **Actions → "Atualizar dados de mercado" → Run workflow**. Isto cria `data/market.json` com os dados reais.
5. **Settings → Pages → Build and deployment**: Source = *Deploy from a branch*, Branch = `main`, pasta `/ (root)`.
6. Passados 1–2 minutos, a página fica em `https://<o-teu-utilizador>.github.io/radar-liquidacoes/`.

A partir daí, a Action corre todos os dias úteis às 21:45 UTC, depois do fecho de Wall Street.

## Manutenção

- **Datas da Fed e do CPI**: estão no topo do `<script>` em `index.html` (`FIXED_EVENTS`). Atualizar uma vez por ano em
  federalreserve.gov/monetarypolicy/fomccalendars.htm e bls.gov/schedule/news_release/cpi.htm.
  As datas atuais vão até dezembro de 2027.
- **Feriados, vencimentos de opções e fins de trimestre** são calculados automaticamente.
- O passo dos fundamentais está marcado como opcional: se a Yahoo o bloquear, os preços continuam a ser atualizados e a página das oportunidades mostra os dados da última corrida boa.
- **Fontes dos preços**: a Yahoo bloqueia muitas vezes os servidores do GitHub (erro 429). Por isso, cada série tem alternativas: o **FRED** (Reserva Federal de St. Louis) para o S&P 500 e o Nasdaq 100, e a **CBOE** (fonte oficial) para o VIX e o VIX3M. O FRED só tem fechos e pode ter um dia de atraso. O rodapé da página mostra que fonte foi usada.
- **Fundamentais bloqueados?** Não há alternativa gratuita aos preços-alvo da Yahoo. Se a Action não os conseguir obter, corre no teu computador (precisa só de Python 3):
  ```
  python scripts/fetch_fundamentals.py
  git add data && git commit -m "Fundamentais" && git push
  ```
- Se a Action falhar, recebes um email do GitHub e a página continua com os últimos dados bons.

## Ficheiros

| Ficheiro | Para quê |
|---|---|
| `index.html` | A página (HTML, CSS e JS num só ficheiro) |
| `data/market.json` | Dados gerados pela Action, não editar à mão |
| `oportunidades.html` | Página das oportunidades |
| `simulacao.html`, `js/sim.js` | Carteira simulada e janela "Simular compra" |
| `data/history.json` | Histórico de preços por ação (gerado) |
| `data/simulacoes.json` | Ordens simuladas, se ligares a sincronização ao GitHub |
| `scripts/fetch_data.py` | Descarrega os preços (só biblioteca padrão do Python) |
| `scripts/fetch_fundamentals.py` | Composição dos índices (Wikipedia) e preços-alvo e fundamentais (Yahoo). Demora 3–6 minutos |
| `data/fundamentals.json`, `data/universe.json` | Gerados pela Action |
| `.github/workflows/update-data.yml` | Agendamento diário |
| `scripts/make_demo.mjs` | Gera `preview.html` com dados simulados, opcional |

## Limites

Não existem dados públicos de liquidações nas ações, como há nas cripto (ex.: Coinglass). A página mostra **onde** e **quando** o risco de vendas em cascata é maior, não prevê liquidações. O indicador é heurístico e serve como ferramenta de informação. Não é aconselhamento financeiro.
