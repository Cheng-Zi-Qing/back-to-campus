# Lessons: downloads, near and far, materials, looks and publishing

Techniques, and failures with their cause, from the lane `loading`. Rules that belong to one subject go into its own document: `docs/RUNTIME.md` and `docs/MATERIALS.md`. Lessons up to 2026-12-31 are in [DETAIL_PLAYBOOK.md](../DETAIL_PLAYBOOK.md).

## Tests that fail because the computer is busy (2026-12-31)

- Sound tests ran into their limit of 5 seconds while three sessions worked at once, and passed alone. All tests, `pnpm check` and a map build now wait for each other (`tools/browserTurn.mjs`); before, `pnpm test` waited for nobody
- Giving the tests half of the cores did not help, and was not kept. With ten other cores busy, in three runs each: 5, 0 and 0 tests over the limit with all cores, 0, 9 and 4 with half of them. The limit is counted on the clock, and the clock does not care who took the time
- The limit is 30 seconds since then (`vite.config.ts`, agreed with the user). It only ends a test that hangs; the slowest sound test took 17 seconds on the fullest computer
- Before calling a failure a time limit, read the error: only `Test timed out` is one. Then run that file alone
