const { createApp } = require('./app');
const PORT = process.env.PORT || 3000;
const app = createApp();

async function start() {
  await app.locals.ready;
  const server = app.listen(PORT, () => {
    console.log(`Servidor escuchando en http://localhost:${PORT}`);
  });

  const shutdown = signal => {
    console.log(JSON.stringify({ nivel: 'info', mensaje: 'Cerrando servidor', signal }));
    server.close(async error => {
      if (error) {
        console.error(error);
        process.exitCode = 1;
      }
      try {
        await app.locals.close();
      } catch (closeError) {
        console.error(closeError);
        process.exitCode = 1;
      }
    });
  };

  process.once('SIGINT', shutdown);
  process.once('SIGTERM', shutdown);
}

start().catch(error => {
  console.error(JSON.stringify({ nivel: 'error', mensaje: error.message }));
  app.locals.close().catch(closeError => console.error(closeError));
  process.exitCode = 1;
});
