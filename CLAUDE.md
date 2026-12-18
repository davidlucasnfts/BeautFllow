## graphify

This project has a knowledge graph at graphify-out/ with god nodes, community structure, and cross-file relationships.

Rules:
- When graphify-out/graph.json exists, run `graphify query "<question>"` before your first grep, search or source-file read for a codebase question, and put this rule in every subagent prompt that explores code. Read raw files only for lines the graph or an earlier read already located. Use `graphify path "<A>" "<B>"` for relationships and `graphify explain "<concept>"` for focused concepts. When the answer is under a Markdown heading, `graphify section "<heading>"` prints that section's text, so the .md need not be opened. These return a scoped subgraph, usually much smaller than GRAPH_REPORT.md or raw grep output.
- If graphify-out/wiki/index.md exists, use it for broad navigation instead of raw source browsing.
- Read graphify-out/GRAPH_REPORT.md only for broad architecture review or when query/path/explain do not surface enough context.
- After modifying code, run `graphify update .` to keep the graph current (AST-only, no API cost).
- A committed graphify-out/graph.json is rewritten whole on every build, so a large diff to it in a pull request is expected. Do not flag it as churn or suggest skipping the graph rebuild or its hooks.


## Cofre (Obsidian)

Memória entre sessões deste projeto: `C:\Users\David Lucas\Documents\Cofre\StudioFlow\`.

- **Antes de qualquer coisa**, ler `_estado-atual.md` dessa pasta.
- **Logo no início**, conferir erros novos de produção: Sentry (`organizesystem/studioflow`, issues não resolvidas) e erros de execução da Vercel (projeto `studioflow`). Se houver, avisar o David antes de seguir.
- **Ao encerrar a sessão**, criar `Sessões/AAAA-MM-DD.md` (o que foi feito, em linguagem de negócio) e atualizar o `_estado-atual.md`.
- **Decisão importante** vira nota em `Decisões/` (data, decisão, alternativas, motivo).
- Não duplicar o que já está nos arquivos do projeto: o cofre guarda estado e decisões, e aponta para o resto.

## Encerrar a sessão

Quando David pedir para encerrar ("encerre a sessão"), executar nesta ordem:

1. **Registros:** atualizar `SESSION-CONTEXT.md` e `MEMORY.md` (só se o código ou o escopo do app mudou), a nota da sessão e o `_estado-atual.md` no cofre.
1b. **Repositório da marca (Muse):** se a marca, os ícones ou o que o app faz mudaram na sessão, atualizar `BRIEFING.md`/`MARCA.md`/`marca/` no clone local `C:\Users\David Lucas\Documents\PROJETOS IA\studioflow-muse` (GitHub privado `davidlucasnfts/studioflow-muse`), commitar e dar push lá (repositório separado, sem deploy). Mantém só o resumo, nunca código nem segredos.
2. **Checklist pré-commit do `AGENTS.md`** (rotas/links de teste, arquivos órfãos, `npm run check`, documentação, erros novos). Se algo falhar, parar e avisar — não commitar.
3. **Um único commit local agrupado**, no formato do projeto (`tipo(escopo): descrição`), adicionando **só os arquivos alterados na sessão** pelo nome — nunca `git add -A`/`git add .` — e **nunca** `.env` ou arquivos com segredos.
4. **Push: NÃO subir sozinho.** Perguntar "quer subir (push) agora?" e só executar se David disser sim. Deploy exige homologação local validada por ele.
5. Rodar `graphify update .` e **copiar o grafo para o cofre** (`graph.json`, `manifest.json` e `cache/` de `graphify-out/` para `C:\Users\David Lucas\Documents\Cofre\_backups\grafos\StudioFlow\`) — cópia de segurança, pois o grafo não vai para o git e a pasta não tem backup.
6. Dar o resumo do que foi feito, em linguagem de negócio.

Se não houve mudança de arquivos, não criar commit vazio.

## Biblioteca de skills/agentes (fases futuras)

Skills e agentes fora do uso diário ficam em `C:\Users\David Lucas\.claude\_biblioteca\` (não carregam sozinhos). Para imagem, vídeo, efeitos visuais ou anúncios, ler `_biblioteca\README.md` e usar o SKILL.md/agente de lá.
