import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    /* Run tests serially — many suites mutate the same in-memory DB,
       and parallelism introduces hard-to-debug race conditions.  */
    fileParallelism: false,

    /* Each suite file gets its own setup/teardown via the helper,
       but globalSetup starts and stops the in-memory MongoDB once. */
    globalSetup: './tests/globalSetup.js',

    /* Generous timeout — the first mongodb-memory-server launch
       downloads the binary on Windows and can take a minute.      */
    testTimeout: 30_000,
    hookTimeout: 30_000,
  },
});
