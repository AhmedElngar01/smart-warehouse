const app = require('./app');
const { bootstrap } = require('./services/bootstrap');
const { migrateTenants } = require('./services/migrateTenants');

const port = Number(process.env.PORT || 3000);

(async () => {
  await migrateTenants();
  await bootstrap();
  app.listen(port, '0.0.0.0', () => console.log(`Server listening on ${port}`));
})().catch(error => {
  console.error(error);
  process.exit(1);
});
