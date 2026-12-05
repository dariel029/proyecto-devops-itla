# Lecciones aprendidas

## Persistencia y pruebas

El almacenamiento en memoria era sencillo, pero perdía tareas al reiniciar y no modelaba un despliegue real. SQLite aporta persistencia sin un servicio externo y mantiene pequeño el entorno local. `DB_PATH` permite aislar datos de desarrollo; Jest usa `:memory:` por prueba y valida aparte la persistencia entre conexiones sobre un archivo temporal.

## Dependencias nativas y contenedores

`sqlite3` necesita un módulo nativo. Alpine requiere herramientas de compilación en caso de no disponer de un binario precompilado compatible. El Dockerfile las instala durante la construcción y las elimina luego, manteniendo la imagen final más pequeña y ejecutando como usuario no privilegiado.

## Calidad automatizada

Una verificación de sintaxis no sustituye al análisis estático ni a las pruebas de comportamiento. ESLint detecta problemas estáticos; Jest/Supertest ejercita rutas, validación, alertas y persistencia. El umbral mínimo evita que el pipeline acepte cambios con cobertura insuficiente.

## Monitoreo

Los logs JSON son fáciles de recopilar y filtrar, y las métricas permiten identificar errores sin incorporar una plataforma pesada. La alerta de esta práctica es deliberadamente simple y local al proceso: no reemplaza un sistema de notificaciones, persistencia de métricas o agregación centralizada.

## Entrega continua y limitaciones

GitHub Actions delega las compilaciones de Docker al runner remoto, reduciendo el consumo de la PC de desarrollo. GHCR aloja las versiones etiquetadas y Pages sirve el frontend estático. Pages no ejecuta Node ni ofrece almacenamiento persistente, por lo que la API y su SQLite permanecen en el contenedor. El flujo no depende de Azure ni de servicios pagos.
