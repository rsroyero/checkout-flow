---
name: finish-step
description: Cierra cada paso del proyecto checkout-flow antes de entregarlo al usuario. Ejecuta todas las verificaciones automáticas (arquitectura, tipos, lint, pruebas con cobertura mínima de 90 %, build y términos prohibidos), revisa la documentación y propone el commit en Conventional Commits sin ejecutarlo. Úsala SIEMPRE al terminar cualquier paso que cambie archivos del repositorio, antes de decir que el paso está listo. Triggers: "terminar paso", "cerrar paso", "listo el paso", "verifica todo", "qué commit hago", "finish step".
---

# Cierre de un paso

Un paso no está terminado hasta completar estas cuatro partes, en orden.

## 1 · Verificaciones automáticas

Desde la raíz del repo:

```bash
node .claude/skills/finish-step/scripts/finish-step.mjs
```

| Verificación | Qué revisa |
|---|---|
| Arquitectura hexagonal | El verificador de la skill `hexagonal-architecture` |
| Backend: tipos, lint, pruebas y build | `tsc --noEmit`, ESLint + Prettier **sin `--fix`**, `npm test` (falla si la cobertura global baja de 90 %) y `npm run build` |
| Frontend: lint, pruebas y build | oxlint + `prettier --check`, `npm test` (mismo umbral de 90 %) y `npm run build` (incluye `tsc -b`) |
| Términos prohibidos | Que los términos de `.claude/forbidden-terms.local` (uno por línea, archivo ignorado por git) no aparezcan en archivos versionados o nuevos, en el nombre de la rama ni en los mensajes de commit de la rama |

Si algo falla, corrígelo y vuelve a ejecutar el script hasta que todo pase. Si falla el formato, `npm run lint` (backend, con `--fix`) o `npm run format` (frontend) lo corrige. Nunca escribas un término prohibido en un archivo versionado, ni siquiera en este script o en una prueba.

## 2 · Revisión manual

- [ ] El paso hace solo lo que se pidió; nada adelantado ni agregado sin aceptación explícita.
- [ ] Si cambió `backend/src`, se siguió el checklist de la skill `hexagonal-architecture`.
- [ ] La documentación (`README.md`, `backend/README.md`, `docs/*.md`, `CLAUDE.md`) refleja lo agregado: breve, solo lo implementado, sin secciones "pendiente".
- [ ] Si cambió código, pasa el checklist de la skill `clean-code`.

## 3 · Commit

No ejecutes `git add`, `git commit` ni `git push`: el usuario hace los commits.

- Propón el mensaje en Conventional Commits (`feat:`, `fix:`, `test:`, `docs:`, `refactor:`, `chore:`), en inglés y sin términos prohibidos.
- Las reglas de una entidad y sus pruebas van en un mismo commit.
- Si hay cambios pendientes de pasos distintos, propón un commit por paso con sus comandos `git add` (y `git add -p` para un archivo compartido).

## 4 · Informe

Cierra con un bloque breve:

```
Cierre del paso
- Verificaciones: ✔ (cobertura: sentencias X% · ramas X% · funciones X% · líneas X%)
- Revisión manual: ✔ (o los hallazgos y cómo se corrigieron)
- Commit sugerido: <tipo>: <mensaje>
```
