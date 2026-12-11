# Spike S4: Netlify Blobs con consistencia fuerte y `onlyIfMatch`

Tarea 1.4. Requisitos: 7.8, 7.12 y los contadores de la decisión D2 del diseño.

## Resultado

**Criterio de salida no cumplido en `netlify dev`.** El incremento por compare-and-swap (CAS) pierde actualizaciones en la sandbox local: en 14 ejecuciones (2 + 12), el contador final igualó a los éxitos reportados solo en 2. Con 10 éxitos reportados, el contador final fue 8, 9 o 10. Producción no se pudo verificar (ver "Límites del spike").

| Aspecto | Resultado |
|---|---|
| API real (`@netlify/blobs` 11.1.12) | `getStore({ name, consistency: 'strong' })`. `store.getWithMetadata(key, { type: 'json', consistency: 'strong' })` devuelve `{ data, etag, metadata }` o `null`. `store.set(key, value, { onlyIfNew: true })` y `{ onlyIfMatch: etag }` son excluyentes en los tipos. `set` devuelve `{ modified: boolean, etag?: string }`. |
| `onlyIfNew` con clave existente | `modified: false`, sin `etag`, sin excepción. |
| `onlyIfMatch` con ETag distinto | `modified: false`, sin excepción. |
| `onlyIfMatch` con ETag correcto | `modified: true` y `etag` nuevo (MD5 del contenido entre comillas). |
| `onlyIfMatch` sobre clave **inexistente** | Lanza `BlobsInternalError` (404). No devuelve `modified: false`. |
| `modified` | Es la única señal de pérdida de la carrera. El perdedor recibe `modified: false`, debe releer con lectura fuerte y reintentar. |
| Reintentos | Con 10 incrementos concurrentes sobre una clave y espera aleatoria de 10 a 60 ms hubo entre 15 y 23 reintentos en total (hasta 5 por petición). Todas las peticiones acabaron dentro de 30 intentos. El límite de 4 reintentos del diseño no bastaría con 10 simultáneas, pero esa contención no es realista con unas 200 solicitudes diarias. |
| Plan B (clave única por petición, conteo con `list`) | 5 de 5 ejecuciones: 10 claves escritas, 10 listadas. Funciona en la sandbox. |

## Causa de la pérdida de actualizaciones en local

`netlify dev` usa `BlobsServer` (`@netlify/blobs/dist/server.js`). En su `put`, la comprobación de `if-match` e `if-none-match` y la escritura (`writeFile` + `rename`) están separadas por varios `await`. Dos peticiones pueden pasar la comprobación con el mismo ETag y ambas escribir. La segunda sobrescribe a la primera y también recibe `modified: true`. Es una limitación de la sandbox, no de la lógica del contador.

## ¿La sandbox equivale a producción?

No. Comparten la forma de la API (`modified`, `etag`, `getWithMetadata`). Diferencias:

- Local: sistema de archivos, un solo proceso, sin propagación eventual, y CAS **no atómico** (ver arriba).
- Producción: el comentario de tipos del paquete y la documentación (V9 del diseño) indican que, si una escritura concurrente gana, las demás reciben `modified: false`. No se comprobó empíricamente.

## Comando

```bash
source ~/.nvm/nvm.sh && nvm use 22
CI=true npm_config_cache=/tmp/s4-npm-cache npx --yes netlify-cli dev --offline --port 8884 --no-open \
  --command 'python3 -m http.server 4299 --directory /tmp' --target-port 4299 < /dev/null
curl localhost:8884/api/spike-blobs            # CAS: 10 incrementos concurrentes
curl "localhost:8884/api/spike-blobs?mode=b"   # plan B
```

Notas:

- `--offline` evitó enlazar un sitio. No se inició sesión.
- Con la caché npm por defecto, el `postinstall` de `netlify-cli` falló (`spawn sh ENOENT`, probablemente por `npx` concurrentes de otros spikes). Se resolvió con una caché temporal.
- Sin `CI=true` y sin stdin, el CLI pregunta si mueve el token al llavero. No se respondió.
- El proyecto no tiene framework detectado, así que `--command` con un servidor estático dummy fue necesario.
- La función `netlify/functions/spike-blobs.mts` se borró al terminar.

## Límites del spike

- No se probó en producción (requiere sitio enlazado y despliegue). La atomicidad del CAS en producción sigue **sin verificar**.
- La prueba usa 10 solicitudes sobre una sola clave, más contención que la real.

## Decisión trasladada al diseño

1. **No validar exactitud del CAS bajo concurrencia en `netlify dev`.** La lógica de reintento se prueba con un doble de `Store` con CAS atómico (`modified: false` en conflicto).
2. **Mantener D2 (CAS) como diseño principal, condicionado a repetir esta prueba (10 concurrentes) en un deploy preview.** Si en producción el contador final difiere de los éxitos, activar el **plan B**: una clave única por petición (`<contador>/<ventana>/<id>`), conteo con `list({ prefix })` y limpieza por fecha. Coste: un `list` por petición.
3. Ajustes a D2:
   - Si `getWithMetadata` devuelve `null`, usar `onlyIfNew`; si devuelve datos, `onlyIfMatch`.
   - `onlyIfMatch` sobre una clave borrada entre lectura y escritura lanza error 404: capturarlo y tratarlo como conflicto reintentable.
   - Leer siempre con `consistency: 'strong'`.
   - Tras agotar reintentos, 503 `UNAVAILABLE` (falla cerrada).
4. Riesgo: si en producción el CAS se comportara como la sandbox, el contador contaría de menos y dejaría pasar solicitudes extra al cap. Por eso la verificación en preview es previa a publicar.
