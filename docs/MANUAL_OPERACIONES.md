# Manual de operaciones

## Comprobaciones de servicio

- `GET /health` confirma que el servicio responde y que SQLite acepta una consulta. La respuesta normal es HTTP 200 con `{"estado":"ok"}`. Docker ejecuta este endpoint como healthcheck.
- `GET /metrics` presenta `solicitudes`, `errores`, `tareas`, `segundosActivo`, memoria (`rssBytes`, `heapUsedBytes`), `estado` y `alertas`.
- La aplicación escribe una línea JSON por cada solicitud HTTP en stdout: nivel, método, ruta, código de estado, duración en milisegundos, timestamp ISO y estado de alerta. En un contenedor, consulte estos eventos con `docker logs`.

## Alertas y respuesta

Una respuesta HTTP `4xx` o `5xx` incrementa `errores`. Cuando el total supera cero, `/metrics` cambia a `degradado` y devuelve el código `ERRORES_HTTP_MAYOR_A_CERO`. La alerta es acumulativa durante la vida del proceso y no representa una alerta remota; se puede instrumentar con un recolector externo si se requiere notificación.

1. Consulte `/health` para distinguir indisponibilidad de un error puntual.
2. Revise `/metrics` y determine si el crecimiento de errores coincide con solicitudes de cliente (`4xx`) o fallos de servidor (`5xx`) en los logs.
3. Verifique que el volumen de `/app/data` esté montado y tenga espacio y permisos de escritura si la aplicación no puede acceder a SQLite.
4. Corrija la causa y despliegue una nueva imagen. Reiniciar el proceso reinicia las métricas en memoria; los datos de tareas se conservan en el volumen.

No existe una ruta de producción para provocar errores artificiales. Las pruebas ejercitan alertas de forma controlada enviando solicitudes que obtienen `404`.

## Respaldo y persistencia

La base predeterminada del contenedor está en `/app/data/tareas.db`. Mantenga el volumen Docker `tareas-data` entre actualizaciones. Para respaldar, detenga o pause escrituras antes de copiar el archivo, o use una herramienta SQLite que produzca una copia consistente. Verifique el respaldo restaurándolo en una instancia de prueba.

## Operación diaria

```sh
curl http://localhost:3000/health
curl http://localhost:3000/metrics
docker logs <contenedor>
```

El servidor cierra el listener HTTP y la conexión SQLite al recibir `SIGINT` o `SIGTERM`. GitHub Actions mantiene los registros de compilación y publicación del pipeline en la pestaña **Actions**.
