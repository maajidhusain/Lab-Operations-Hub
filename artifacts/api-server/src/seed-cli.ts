import { pool } from "@workspace/db";
import { runSeed } from "./seed";

runSeed()
  .then(async (msg) => {
    // eslint-disable-next-line no-console
    console.log(msg);
    await pool.end();
    process.exit(0);
  })
  .catch(async (err) => {
    // eslint-disable-next-line no-console
    console.error(err);
    await pool.end();
    process.exit(1);
  });
