# Reporte: quality-tooling

Rama `chore/quality-tooling`, creada desde `a53f25b` (rama base `chore/upgrade-angular-primeng`). Sin push.

## Commits
- 5fdc42b test: fix failing specs with shared testing helper
- e0b5556 chore: add ESLint (angular-eslint 21, flat config) and fix findings
- 397d0ef docs: update steering for lint, format, tests and real bundle budget
- 552c641 chore: add Prettier config and format scripts
- b955e6c style: format codebase with Prettier (no functional changes)

## Verificación final (sobre b955e6c)
- `npm run lint`: 0 errores, 0 avisos.
- `npm run format:check`: OK.
- `ng test --watch=false --browsers=ChromeHeadless`: 28/28 (antes 11 de 15 fallaban).
- `ng build`: OK. Aviso de presupuesto: initial 1.28 MB vs warning de 500kb (error en 1.5mb).

## Causa de los tests rotos
No faltaba solo `TranslateService`: los specs tampoco importaban los módulos PrimeNG, ni `providePrimeNG()`, ni animaciones, ni los componentes hijos (home). Helper en `src/testing/testing-providers.ts`.

## Reglas desactivadas (eslint.config.js)
- `@angular-eslint/prefer-standalone`, `prefer-inject`, `template/prefer-control-flow`: el proyecto sigue en NgModules y el dueño pidió no migrar a standalone/signals/control flow.
- Inline en template: `template/elements-content` (work-experience, el `<a pButton label>` renderiza el texto vía `label`) y `template/mouse-events-have-key-events` (navbar, el icono sol/luna solo cambia al hover y el botón ya es operable con teclado).

## Cambios con efecto visible o de comportamiento
- Nueva clave i18n `section6.close` (en/es/fr): `aria-label` del icono de cerrar en recomendaciones, que ahora tiene `role="button"`, `tabindex="0"` y cierra con Enter.
- `alt` añadido a imágenes (nombre del proyecto, curso, experiencia, recomendado).
- Sin cambios de lógica en el resto (tipos inferidos, const/let, imports y constructores/hooks vacíos eliminados, `any` tipado).

## Cambios de modo 644→755
`git config core.fileMode` ya es `false` en este repo, por eso `git status` está limpio. Con `git -c core.fileMode=true diff --summary` se ven 169 archivos con `mode change 100644 => 100755` (el hallazgo previo hablaba de 173). Ningún commit los incluye (se añadió todo por ruta). Para restaurar, tras confirmarlo:
- `git diff --summary | ...` no aplica; usar: `git -c core.fileMode=true diff --summary | awk '/mode change 100644 => 100755/ {print substr($0, index($0,$6))}' | xargs -d '\n' chmod 644`
- Comprobar con `git -c core.fileMode=true status --short` (debe quedar vacío).
- No se ejecutó chmod ni se tocó `core.fileMode`.

## Pendientes
- Netlify: no hay `netlify.toml`; se sugiere que el build corra `npm run lint && npm run format:check` (y tests si hay Chrome) antes de `npm run build`. No se cambió.
- Aviso de presupuesto 500kb (initial 1.28 MB): requiere lazy routes / reducir módulos PrimeNG.
- `npm install` de las nuevas devDependencies reporta vulnerabilidades en dependencias de desarrollo; revisar con `npm audit --omit=dev` antes de release.
- Reactivar `prefer-standalone`/`prefer-inject`/`prefer-control-flow` si se migra.
- README sigue desactualizado.
