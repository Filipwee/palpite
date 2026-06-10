---
name: use-server-exports-rule
description: Arquivos 'use server' só podem exportar funções async — const/re-export quebram em runtime
metadata:
  type: feedback
---

Em arquivos com a diretiva `"use server"` (as Server Actions em `actions/*.ts`), **só exporte funções async**. Exportar `const`, `let`, número, objeto ou re-export (`export { X }`) compila no build mas **quebra em runtime com HTTP 500**: "A 'use server' file can only export async functions".

**Why:** O Next valida os exports de Server Actions só quando a action é invocada (não no `next build` estático), então o erro passa despercebido por typecheck e build e só aparece ao usar a tela. Já custou 3 correções neste projeto: `MAX_CODE_ATTEMPTS` (create-room), `POINTS_PER_ROUND` (close-round), e o padrão se repete.

**How to apply:** Em arquivos `'use server'`: constantes viram `const` local (sem `export`); se a constante precisa ser compartilhada, mora num módulo SEM `'use server'` (ex: `lib/scoring.ts`) e é importada. `export interface`/`export type` são OK (apagados na compilação). Ao escrever/revisar uma action, checar: `grep -nE "^export (const|let|var|\{)"` no arquivo deve vir vazio. Relacionado: não importar `node:crypto` em código que pode ir ao bundle do client — usar a Web Crypto global (ver [[build-execution-environment]]).
