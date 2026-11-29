# Changelog

Uma linha por versão (regra de 2026-11-29). O histórico anterior está nas tags `v*` e no `docs/decisions.md`.

## 2.2.1 — 2026-11-29
- patch: Publicidade: "Publicar" e "Guardar e activar" na edição mudam mesmo o estado (PUT e depois PATCH /status); telefones validados e enviados como a API (9XXXXXXXX ou 2XXXXXXXX, com ou sem 244); a pré-visualização do telemóvel segue a app do passageiro (história só mostra o botão no último diapositivo, "app_screen" sem detalhe, detalhe de código e de parceiro como na app, cartão com as mesmas medidas).

## 2.2.0 — 2026-11-29
- minor: Publicidade (Promoções > Publicidade): lista, detalhe com resumo e estatísticas por dia (gráfico e exportação XLSX para o patrocinador), formulário com pré-visualização do anúncio num telemóvel, e acções de estado (activar, pausar, arquivar, voltar a rascunho, duplicar). Lib 7.3.0. Precisa da API 4.1.0.

## 2.1.0 — 2026-11-29
- minor: fase UI (componentes partilhados de lista, detalhe e revisão; filas de validação de viaturas, documentos e carregamentos; editor das faixas de preço) e fase Dados (listas por cursor, contagens e totais do servidor, resumos diários na Home e nas métricas, pesquisa de entidades, Work paginado); a auditoria guarda só as coordenadas do browser, sem geocodificação de terceiros. faixas de preço com nome opcional (aparece no painel e em "Tarifa aplicada" no detalhe da corrida). Precisa da API 4.0.0.
