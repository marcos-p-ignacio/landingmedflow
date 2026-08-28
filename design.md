# Diretrizes de design — Landing AutiVis Health

## Objetivo e público

A landing apresenta a AutiVis Health a gestores hospitalares e, secundariamente, a médicos. A página deve explicar a solução com clareza, transmitir segurança operacional e conduzir à solicitação de demonstração.

## Identidade visual

- Marca: AutiVis Health.
- Descritor: IA para pré-autorização cirúrgica.
- Azul-marinho: `#011439`.
- Azul principal: `#0390C9`.
- Azul-claro: `#8FCDEA`.
- Fundo claro: `#F2F7FB`.
- Texto escuro: `#07152F`.
- Logos oficiais: arquivos `autivis-*` em `assets/`.
- O nome e o logo MedFlow não devem aparecer nos materiais públicos.

## Linguagem da página

- Priorizar mensagens para gestores hospitalares: eficiência operacional, visibilidade do fluxo, antecipação de pendências e rastreabilidade.
- Manter a decisão humana explícita; a IA organiza e apoia a conferência.
- Evitar promessas clínicas ou regulatórias não comprovadas.
- Não apresentar validação TUSS, parceiros ou instituições como aprovados sem confirmação expressa.
- Títulos largos, diretos e com no máximo duas ou três linhas no desktop.
- Evitar seções excessivamente altas ou textos soltos que aumentem o scroll sem acrescentar informação.

## Estrutura visual atual

1. Navegação e chamada para demonstração.
2. Hero com proposta de valor, monograma e dashboard demonstrativo.
3. Problema operacional antes da autorização.
4. Benefícios e visão do fluxo em bento compacto.
5. Processo em quatro etapas.
6. Carrossel com três telas do produto.
7. Segurança, responsabilidade e revisão humana.
8. CTA final e rodapé.

## Prints do produto

### Pastas

- `product-screenshots/incoming/`: entrada privada para novos prints brutos. O conteúdo é ignorado pelo Git e nunca deve ser referenciado pela landing.
- `assets/product-screenshots/`: somente imagens tratadas, anonimizadas, achatadas e aprovadas para uso público.

### Telas atuais

- `dashboard-demo-v2.png`: visão executiva do fluxo.
- `solicitacoes-demo-v2.png`: solicitações centralizadas.
- `analise-ia-demo-v2.png`: análise estruturada por IA, sem validação TUSS.

### Regras obrigatórias

- Nunca publicar nomes, documentos, carteirinhas, datas de nascimento, contatos, identificadores de conta, hospitais, números de solicitação ou textos clínicos reais.
- Substituir o conteúdo sensível por dados inteiramente sintéticos; não usar blur ou pixelização.
- Remover referências a operadoras, laboratórios, hospitais e parceiros reais, salvo aprovação expressa para publicação.
- Trocar a marca MedFlow por AutiVis e usar a paleta oficial.
- Exportar uma nova imagem raster achatada e sem metadados identificáveis.
- Marcar o mockup como ambiente ou conteúdo demonstrativo.
- Conferir visualmente e por OCR antes de referenciar o arquivo no site.
- Mostrar a página localmente para aprovação antes de commit, push ou publicação.

## Como fornecer novos prints

1. Copiar os arquivos brutos para `product-screenshots/incoming/`.
2. Informar qual tela deve substituir ou complementar na landing.
3. Manter os originais apenas nessa pasta privada.
4. Salvar a versão final tratada em `assets/product-screenshots/` com nome descritivo e versionado.

## Estado de aprovação

- Os três mockups atuais são material demonstrativo em avaliação.
- A inclusão do Grupo Santa Joana ou de qualquer outro parceiro não está aprovada.
- Nenhuma alteração visual feita nos mockups implica mudança já realizada no produto real.

## Qualidade técnica da landing

- O modal deve manter o foco de teclado dentro do diálogo, fechar com `Escape` e devolver o foco ao botão que o abriu.
- O menu móvel deve expor seu estado com `aria-expanded` e fechar ao selecionar um link, clicar fora ou pressionar `Escape`.
- A página deve manter favicon, Open Graph e Twitter Card apontando apenas para ativos públicos e anonimizados.
- O formulário aceita somente JSON, limita o corpo a 8 KB e aplica limites específicos a cada campo.
- A proteção antispam combina honeypot, tempo mínimo de preenchimento e até cinco tentativas por IP em dez minutos por instância ativa.
- Logs técnicos não devem conter nomes, contatos, corpo da requisição ou respostas completas do provedor de e-mail.
- Headers de segurança devem ser equivalentes no servidor local e na Vercel, incluindo CSP, `nosniff`, política de referência, bloqueio de frames e política de permissões.

## Analytics — versão de 28/08/2026

- Ajuste solicitado por Marcos: aviso discreto, texto curto, largura reduzida e sombra suave; botões claros de igual destaque, com área de toque mínima de 44 px. Título preservado para leitores de tela. Consentimento e recusa mantidos, sem mudar o comportamento da coleta.

- Fluxo GA4 `G-GCS8P12TYV`, fornecido por Marcos. Implementação e pendências em `analytics.md`.
- Consentimento prévio; aceitar/recusar com igual destaque e revisão pelo rodapé. Formulário independente da escolha.
- Nenhum dado digitado nos eventos personalizados. Não ativar GA ou Clarity em localhost, IPs ou previews Vercel.
- Somente confirmação positiva da API para contar lead; cliques, tentativas e respostas antispam não são leads.
- Clarity `y9leiwpx6f`: mapas de calor e reprodução da navegação após consentimento v2 (o aceite antigo de GA não é reutilizado). Modal, formulário e retorno mascarados explicitamente. Sinal de publicidade negado. Guardas de URL/referrer limitam a cobertura; ver `analytics.md`.
- Marcos autorizou revisão e commit/push no `main` se aprovado tecnicamente. Confirmou medição otimizada desativada no GA4, conexão Clarity–GA4, Masking Strict e Cookies Off. Essas configurações foram informadas pelo usuário; recebimento de eventos e mascaramento em gravações reais ainda dependem de verificação pós-publicação. Checklist em `analytics.md`.
