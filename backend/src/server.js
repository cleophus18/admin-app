import 'dotenv/config';
import { app, config } from './app.js';

app.listen(config.PORT, () => {
  console.log(`ORBIT API listening on port ${config.PORT}`);
});
