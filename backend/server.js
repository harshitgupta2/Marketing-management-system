import app from "./src/app.js";
import { assertRuntimeEnv, env } from "./src/config/env.js";

assertRuntimeEnv();

app.listen(env.port, () => {
  console.log(`EDMO API listening on port ${env.port}`);
});
