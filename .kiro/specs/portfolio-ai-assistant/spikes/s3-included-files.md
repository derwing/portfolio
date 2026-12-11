# Spike S3: `included_files` y ruta de `knowledge.md` (tarea 1.3)

Requisitos: 19.16, 19.17.

## Resultado

- **En `netlify dev`: verificado.** Con `included_files = ["src/resources/knowledge.md"]` en `[functions]`, la función de prueba resolvió `path.resolve(process.env['LAMBDA_TASK_ROOT'] ?? process.cwd(), 'src/resources/knowledge.md')` y devolvió `length: 16032` (caracteres; 16 284 bytes, coincide con `wc -m`/`wc -c`).
- En `netlify dev`, `LAMBDA_TASK_ROOT` vale la raíz del repositorio (`/home/derwing/Workspace/Github/portfolio`), igual que `process.cwd()`. La ruta resuelta fue `<raíz del repo>/src/resources/knowledge.md`.
- **En el paquete desplegado: no verificado con un deploy real** (no se hizo deploy ni se enlazó ningún sitio). Lo esperado, según la documentación y los hilos oficiales de Netlify:
  - `included_files` se interpreta relativo al directorio base del sitio (la raíz del repo aquí), no a la carpeta de funciones.
  - Los archivos incluidos se empaquetan conservando su ruta relativa al directorio base, de modo que en el runtime quedan en `$LAMBDA_TASK_ROOT/src/resources/knowledge.md` (en AWS Lambda, `LAMBDA_TASK_ROOT` es `/var/task`).
  - El código de la función solo ve lo que está en su paquete; por eso el archivo debe declararse en `included_files`.
- `src/resources/` no está en los `assets` de `angular.json`, así que `knowledge.md` no entra al bundle del cliente (Req 19.17). La comprobación automática sigue a cargo de `check:bundle`.

## Comando

```bash
source ~/.nvm/nvm.sh && nvm use 22
npm_config_cache=/tmp/s3-npm-cache NETLIFY_TELEMETRY_DISABLED=1 CI=true \
  npx --yes netlify-cli dev --offline --port 8883 --no-open \
  --command 'sleep 100000' --target-port 4299 --skip-wait-port
curl -s http://localhost:8883/api/spike-knowledge
```

Notas del entorno:

- `--offline` evitó el login y el enlace a un sitio. `--command 'sleep …'` y `--skip-wait-port` evitan levantar `ng serve`.
- Varias ejecuciones paralelas de `npx` con la caché compartida (`~/.npm`) fallaron con `ENOENT`. Usar una caché npm propia por ejecución (`npm_config_cache`) lo resolvió.
- No se instaló `netlify-cli` en el proyecto.

## Decisión trasladada al diseño

1. Se conserva en `netlify.toml` el bloque `[functions] included_files = ["src/resources/knowledge.md"]` (ruta relativa a la raíz del repo, una de las formas que permite el Req 19.16). El resto del archivo (`command`, `publish`, `NODE_VERSION`, `NPM_FLAGS`, redirect SPA) queda intacto.
2. El loader lee con `path.resolve(process.env['LAMBDA_TASK_ROOT'] ?? process.cwd(), 'src/resources/knowledge.md')`, como ya dice el diseño. Funciona igual en `netlify dev`.
3. Pendiente de confirmar en el primer deploy de preview: que la ruta `$LAMBDA_TASK_ROOT/src/resources/knowledge.md` existe en producción. Si falla, el error del loader debe incluir la ruta resuelta en el log (sin contenido del archivo) para diagnosticarlo.
4. El bloque `[functions]` del diseño añade `node_bundler = "esbuild"`; se incorporará en la tarea de configuración de `netlify.toml`. Este spike solo añadió `included_files`.

## Limpieza

- `netlify/functions/spike-knowledge.mts` eliminado.
- No se tocaron los archivos de otros spikes (`spike-blobs.mts`, `spike-stream.mts`, `netlify/spikes/*`).

## Fuentes

- Netlify Docs, [configuración opcional de funciones](https://docs.netlify.com/build/functions/optional-configuration/): `included_files` en `[functions]` para incluir archivos en el artefacto.
- Netlify Support Forums, [Functions: build and included_files](https://answers.netlify.com/t/functions-build-and-included-files/104856) y [Function unable to load file when deployed](https://answers.netlify.com/t/function-unable-to-load-file-when-deployed/79753): las rutas son relativas al directorio base.
