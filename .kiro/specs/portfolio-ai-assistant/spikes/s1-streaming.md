# Spike S1: streaming real por `/api/chat`

**Resultado: OK en local (`netlify dev`).** Pendiente la confirmación en un deploy preview (tarea del dueño, Req 4.7, 8.9).

## Qué se probó
Función v2 desechable `netlify/functions/spike-stream.mts` (ya borrada) con `config.path = '/api/spike-stream'`. Devolvía un `Response` con un `ReadableStream` que emitía 5 eventos `token` con 500 ms entre cada uno y un `done` final. Cabeceras fijadas por la función: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store, no-transform`, `X-Content-Type-Options: nosniff`. La función no importaba ningún paquete.

## Comandos usados
Node 22.22.3 (`nvm use 22`). Netlify CLI no se instaló en el proyecto. `npx --yes netlify-cli` falló porque otros spikes escribían a la vez en la misma caché `_npx` (`ENOTEMPTY`, `spawn sh ENOENT`). Se instaló la CLI en un directorio temporal fuera del repo (`/tmp/s1-cli`, `npm i netlify-cli`) y se ejecutó desde allí:

```bash
netlify dev --offline --port 8881 --functions netlify/functions --dir src/assets
curl -sN -D headers.txt http://localhost:8881/api/spike-stream
```

`--offline` evitó el login y el enlace a un sitio, y `--dir src/assets` evitó levantar `ng serve`. Con un solo `npx netlify-cli dev` en una máquina sin otros `npx` concurrentes el comando es equivalente.

## Evidencia: llegada escalonada
Hora de llegada de cada línea en `curl -N` (segundos:milésimas):

| Evento | Llegada |
|---|---|
| token 1 | 47.00 |
| token 2 | 47.45 |
| token 3 | 47.95 |
| token 4 | 48.45 |
| token 5 | 48.95 |
| done | 48.97 |

Separación de unos 500 ms entre eventos, sin buffering. Duración total 2,41 s.

## Cabeceras efectivas (local)
```
HTTP/1.1 200 OK
server: Netlify
cache-control: no-store, no-transform
content-type: text/event-stream; charset=utf-8
x-content-type-options: nosniff
x-nf-request-id: <id>
x-nf-invocation-metadata: <base64>
x-powered-by: Express
connection: close
transfer-encoding: chunked
```
`Content-Length` ausente y `Transfer-Encoding: chunked` confirman que la respuesta no se almacena entera. Las cabeceras propias de la función llegan intactas. `x-powered-by: Express` y `x-nf-*` los añade el servidor de desarrollo, no la función. Las cabeceras de `[[headers]]` de `netlify.toml` para `/api/*` no se probaron aquí (no se editó `netlify.toml`).

## Tiempo máximo de la función
No se mide en `netlify dev`. Según la documentación de Netlify ([Functions API](https://docs.netlify.com/build/functions/api/), [límites por defecto](https://answers.netlify.com/t/error-task-timed-out-after-10-02-seconds/119428)):

- Las funciones síncronas tienen por defecto un límite de 10 s.
- Las funciones con respuesta en streaming tienen un límite de 60 s y 20 MB de respuesta.
- Las funciones con respuesta almacenada tienen un límite de 6 MB.

El límite de 10 s del plan por defecto puede aplicar al primer byte o a la ejecución total según el plan, y esto no se puede comprobar en local. Debe confirmarlo el dueño en el deploy preview con un `sleep` mayor de 10 s y menor de 60 s.

## Decisión que se traslada al diseño
1. Se mantiene `chat.mts` como función **v2** (`export default (req, context) => Response` y `export const config = { path: '/api/chat' }`) con un `ReadableStream` de `Uint8Array`. No se necesita `@netlify/functions` para el streaming.
2. Cabeceras de la respuesta SSE tal como están en el diseño: `Content-Type: text/event-stream; charset=utf-8`, `Cache-Control: no-store, no-transform`, `X-Content-Type-Options: nosniff`. No hizo falta `X-Accel-Buffering` ni enviar comentarios `:` de relleno.
3. Se mantiene el timeout interno de Gemini de 25 s: queda por debajo del límite de streaming de 60 s y también cerca del máximo recomendado de 26 s para síncronas.
4. Para `netlify dev` en desarrollo usar `--offline` evita login y enlace. El script de desarrollo del diseño (`[dev]` con `targetPort = 4200`) levanta `ng serve`; para probar solo funciones se puede pasar `--dir` con una carpeta estática.
5. Pendiente (tarea del dueño): en el deploy preview ejecutar `curl -N https://<preview>/api/chat` y comprobar que los eventos llegan escalonados y que el límite efectivo de la función es el esperado.
