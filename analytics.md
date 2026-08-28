# Medição da landing AutiVis

ID fornecido por Marcos em 28/08/2026: `G-GCS8P12TYV`. É um identificador público, não um segredo.

Projeto Clarity fornecido na sequência: `y9leiwpx6f`. Integração condicionada ao consentimento. Não colar o snippet incondicional fornecido pelo painel no HTML.

## Escopo e limites

- Uma propriedade/fluxo GA4 para `autivis.ai`, `www.autivis.ai`, `autivishealth.com` e `www.autivishealth.com`, exclusivamente em HTTPS.
- Verificado: `autivishealth.com` redireciona para `www.autivishealth.com`; `www.autivis.ai` permanece no próprio domínio. Nenhuma alteração de domínio/canonical foi feita.
- Localhost, endereços IP e previews da Vercel nunca carregam scripts de GA4 ou Clarity, mesmo após aceite. O banner local informa essa condição.
- Sem consentimento ou com recusa salva: nenhum script de GA4/Clarity é carregado. Não usa medição sem cookies como alternativa à recusa, Consent Mode avançado ou Google Tag Manager.
- Preferência de consentimento no localStorage próprio, versionada e válida por 180 dias; cookies GA com 180 dias e renovação automática desativada. Navegadores sem storage guardam a decisão apenas na sessão da página.
- Nova chave `autivis.analytics-consent.v2`, com versão interna 2: escolhas antigas da versão exclusiva de GA não são reutilizadas para gravações. A chave antiga é ignorada, sem apagar outros dados locais.
- Recusa/revogação desativa GA, envia negação de consentimento e `stop` ao Clarity, remove `_ga`, `_ga_GCS8P12TYV`, `_clck` e `_clsk` de domínio próprio e recarrega. Sincroniza revogação entre abas do mesmo domínio. Runtimes podem finalizar o envio de eventos previamente capturados ao encerrar; não é possível recuperar transmissões já feitas ou apagar cookies de terceiros via JavaScript da landing.
- Consentimento separado entre domínios. Não configurado cross-domain/linker: só é necessário se houver uma jornada de navegação entre os domínios. A mesma pessoa visitando ambos pode ser contabilizada separadamente.
- URLs enviadas ao GA preservam apenas a origem e `/`; sem query, fragmentos ou referrer. Atribuição detalhada por UTM/referrer fica fora desta versão.
- Sem Google Signals, User-ID, Identify API do Clarity ou publicidade habilitada pela integração. Os parâmetros personalizados GA usam listas fechadas e ignoram campos extras. Não há envio adicional de eventos personalizados ao Clarity.
- GA ainda utiliza identificadores de navegador e dados técnicos; não chamar de anonimização total.

## Clarity: reprodução de navegação e mapas de calor

- Script `https://www.clarity.ms/tag/y9leiwpx6f`, assíncrono, inserido uma única vez após consentimento válido; referrer HTTP do carregamento omitido. Não foi transmitida sessão real nos testes locais.
- Consent API v2: `analytics_Storage: granted`, `ad_Storage: denied` antes da inserção do script. Consentimento de anúncios nunca concedido. Revisar também as configurações remotas antes de publicar.
- Modal, formulário e status possuem `data-clarity-mask="true"` desde o HTML inicial, incluindo mensagens dinâmicas. Não usar `data-clarity-unmask` nessas áreas. Atributos e URLs não devem receber dados pessoais; o mascaramento não equivale a anonimização completa.
- Guarda conservadora de URL: só inicia na raiz ou `/index.html`, sem query, com âncoras públicas conhecidas. Referrer deve estar vazio ou conter apenas origem/raiz (ou `/index.html`), sem query/fragmento. Isso evita enviar caminhos e parâmetros livres, pois o Clarity lê URL/referrer diretamente. **Consequência:** entradas com UTM ou referência a artigos/caminhos específicos não geram Clarity nesta versão; GA continua com payload sanitizado. Não remove parâmetros do endereço do visitante.
- Cookies Clarity: `_clck` tem prazo padrão de 365 dias e `_clsk`, 1 dia, renováveis pelo serviço; não prometer o limite de 180 dias configurado apenas para GA. A validade da autorização continua 180 dias, com limpeza dos cookies próprios na próxima visita sem autorização válida.
- CSP permite `https://*.clarity.ms` apenas em script/img/connect. Não inclui `unsafe-inline`, `unsafe-eval` nem `c.bing.com` (publicidade não habilitada). Conferir a rede após a publicação; bloqueios de endpoints publicitários não devem ser resolvidos abrindo acesso indiscriminado.
- Escopo exclusivo da landing pública com mockups sintéticos. Não aplicar ao programa hospitalar ou a páginas com pacientes.

## Eventos e critérios

| Evento | Parâmetro | Critério |
| --- | --- | --- |
| `page_view` | URL sem query/fragmento | Uma vez por carga de página, depois do aceite |
| `cta_view` | `cta_location`: navigation/hero/final | Botão com pelo menos 50% de área visível; uma vez por carga |
| `cta_click` | `cta_location` | Clique em solicitar demonstração |
| `demo_open` | `cta_location` | Abertura do formulário |
| `demo_start` | `cta_location` | Primeira edição de campo por abertura, sem ler valores |
| `demo_submit` | `cta_location` | Tentativa válida de envio; bloqueio de envio duplo enquanto pendente |
| `generate_lead` | `cta_location` | HTTP OK, `ok: true` e `lead_recorded: true` retornados pela API |
| `demo_error` | `cta_location`, `error_type` | network/rate_limit/validation/server; nunca mensagem livre |
| `demo_close` | `cta_location`, `form_state` | untouched/started/sent; fechamento não significa abandono definitivo |
| `navigation_click` | `link_id` | solution/process/security/learn_more/email |
| `product_slide` | `slide_id`, `direction` | dashboard/requests/analysis; next/previous |
| `section_view` | `section_id` | Pelo menos 50% do título da seção visível; uma vez por carga |

O campo `lead_recorded` da API só é verdadeiro após aceitação pelo provedor de e-mail; não comprova entrega na caixa postal nem contato qualificado. Respostas silenciosas do antispam não contêm esse campo e não geram conversão. Eventos anteriores ao consentimento não são guardados para envio posterior.

## Checklist de lançamento e operação

- [x] Marcos autorizou revisão e, se aprovada tecnicamente, commit/push desta versão em 28/08/2026, incluindo banner e aviso `privacidade.html`. Isso não substitui revisão jurídica, inventário de fornecedores ou política completa do produto.
- [x] **Medição otimizada desativada no GA4**, conforme confirmação de Marcos. Não verificada diretamente no painel pelo Codex; não reativar sem revisar a coleta controlada.
- [ ] Marcar `generate_lead` como evento principal. Não marcar `cta_click` ou `demo_submit` como conversão de lead.
- [ ] Criar dimensões personalizadas de escopo evento: `cta_location`, `link_id`, `slide_id`, `section_id`, `form_state`, `error_type`, `direction`.
- [ ] Definir retenção de dados no GA4 (proposta inicial: 2 meses para dados de eventos/usuários) e revisar compartilhamento e Google Signals. Não afirmar que isso já foi feito.
- [x] Clarity com **Masking Strict**, **Cookies Off** e conexão ao Google Analytics, conforme confirmação de Marcos em 28/08/2026. Não verificado diretamente no painel pelo Codex. Cookies Off evita cookies por padrão; o código envia o sinal de aceite. Não habilitar integrações Ads nesta versão.
- [ ] Clarity: revisar acessos/retenção e não rotular/favoritar sessões sem necessidade (retenção oficial: reprodução 30 dias; cliques/mapas e sessões rotuladas/favoritas nove meses); validar gravação real controlada, mascaramento, rede/CSP e revogação depois de publicação autorizada. Não confundir teste de atributos com prova do mascaramento no serviço remoto.
- [ ] Revisar domínios atendidos, equipe com acesso e necessidade futura de atribuição de campanha/cross-domain.
- [x] Aprovação explícita de commit/push no `main`, condicionada à revisão técnica.
- [ ] Depois da publicação aprovada: validar eventos no Tempo real/DebugView e rede real, consentimento e CSP. Testes locais usam mocks e não validam a configuração remota da propriedade.

## Verificação local

`node --test tests/*.test.js`

Os testes simulam a janela do navegador, o transporte gtag e a fila Clarity. Nenhum teste envia dados ao Google, à Microsoft ou ao provedor de e-mail. IDs de medição não dão acesso administrativo aos painéis, portanto configurações e recebimento remoto permanecem pendentes.

## Reversão

Base anterior à medição: `8703566`. Se a versão impedir o uso dos CTAs/formulário ou carregar rastreamento sem aceite, interromper a divulgação e reverter o commit de analytics com `git revert`, seguido de push autorizado, preservando o histórico. Não usar reset forçado nem excluir arquivos locais alheios à publicação. A reversão do código não apaga dados já enviados aos provedores.

Referências: [configuração GA4](https://developers.google.com/analytics/devguides/collection/ga4/reference/config), [CSP](https://developers.google.com/tag-platform/security/guides/csp), [eventos recomendados](https://developers.google.com/analytics/devguides/collection/ga4/reference/events).

Clarity: [Consent API v2](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-consent-api-v2), [mascaramento](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-masking), [CSP](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-csp), [coleta](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-data), [cookies](https://learn.microsoft.com/en-us/clarity/setup-and-installation/clarity-cookies), [prazos no código Microsoft](https://github.com/microsoft/clarity/blob/master/packages/clarity-js/types/data.d.ts).
