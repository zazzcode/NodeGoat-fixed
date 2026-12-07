# Seed reset failure propagation

The ordinary Cypress specs use `cy.dbReset()` to prepare a database fixture. A failed reset must fail the hook before assertions run. The existing npm entry, test data and ordinary browser assertions are part of the contract.

## Behavior

- The producer waits for each drop, the counter and data writes, and connection close. It tolerates a missing collection and reports other failures through its exit status.
- The Grunt seed task passes the selected environment to the Node child without a shell. It reports nonzero exit, signal, spawn failure and a 30-second timeout as failures independent of Grunt force mode.
- The Cypress command returns the exec chain. It rejects nonzero status and allows up to 45 seconds for npm and Grunt to handle the child.
- Seed diagnostics contain fixed success and failure summaries. Raw child output, configuration, documents and driver errors stay outside the test logs.
- `package.json`, `package-lock.json`, production server behavior and the original fixture data stay unchanged.

## Acceptance

- A successful child permits an ordinary Cypress test body. A child that returns nonzero fails the hook and prevents the test body from running. Exercise both cases with the real Cypress 3.3.1 runtime and an inert seed subprocess.
- The real npm and Grunt entry exits unsuccessfully for a child failure, signal and timeout, and omits canaries written to either child stream.
- On a disposable MongoDB fixture, two successful resets remove each collection's marker and preserve the original record, allocation and counter invariants.
- Check producer errors with synthetic driver responses. Keep the full ordinary application baseline and any dependency migrations as downstream work.
