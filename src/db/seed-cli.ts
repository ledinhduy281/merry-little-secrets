import { initializeDatabase } from './init';

async function main() {
  await initializeDatabase();
  console.log('Seeded Merry Little Secrets database (live: draft, sandbox: open).');
  process.exit(0);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
