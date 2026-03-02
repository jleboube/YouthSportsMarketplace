import knex, { Knex } from 'knex';
import { config } from './env';

const isCompiled = __filename.endsWith('.js');

const knexConfig: Knex.Config = {
  client: 'pg',
  connection: {
    host: config.postgres.host,
    port: config.postgres.port,
    database: config.postgres.database,
    user: config.postgres.user,
    password: config.postgres.password,
  },
  pool: {
    min: 2,
    max: 10,
  },
  migrations: {
    directory: __dirname + '/../migrations',
    extension: isCompiled ? 'js' : 'ts',
  },
  seeds: {
    directory: __dirname + '/../seeds',
  },
};

export const db: Knex = knex(knexConfig);
