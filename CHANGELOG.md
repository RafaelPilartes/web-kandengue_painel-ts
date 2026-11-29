# Changelog

Uma linha por versão (regra de 2026-11-29). O histórico anterior está nas tags `v*` e no `docs/decisions.md`.

## 2.2.1 — 2026-11-30
- patch: **os totais do painel faziam o `count()` e as somas na mesma agregação.** Em produção davam `FAILED_PRECONDITION` (índices em falta) nos totais do passageiro, na receita das concluídas, nos extractos por pessoa e nos carregamentos. Os totais do motorista contavam 4 de 5 corridas. O `BaseFirebaseDAO.aggregate` passa a fazer uma agregação por valor (índices na API 4.2.3).

## 2.2.0 — 2026-11-29
- minor: Publicidade (Promoções > Publicidade): lista, detalhe com resumo e estatísticas por dia (gráfico e exportação XLSX para o patrocinador), formulário com pré-visualização do anúncio num telemóvel, e acções de estado (activar, pausar, arquivar, voltar a rascunho, duplicar). Na edição, "Publicar" e "Guardar e activar" mudam o estado (PUT e depois PATCH /status); telefones angolanos validados como na API; a pré-visualização segue a app do passageiro. Lib 7.3.0. Precisa da API 4.1.0.

## 2.1.0 — 2026-11-29
- minor: fase UI (componentes partilhados de lista, detalhe e revisão; filas de validação de viaturas, documentos e carregamentos; editor das faixas de preço) e fase Dados (listas por cursor, contagens e totais do servidor, resumos diários na Home e nas métricas, pesquisa de entidades, Work paginado); a auditoria guarda só as coordenadas do browser, sem geocodificação de terceiros. faixas de preço com nome opcional (aparece no painel e em "Tarifa aplicada" no detalhe da corrida). Precisa da API 4.0.0.
