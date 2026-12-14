import appConfig from './app.config';
import jwtConfig from './jwt.config';
import databaseConfig from './database.config';

export default () => ({
  ...appConfig(),
  ...jwtConfig(),
  ...databaseConfig(),
});
