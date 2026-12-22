# Security Alert Triage: December 2026

## TL;DR

- 21 Dependabot alerts were open on 2026-12-22. All 21 are fixed by this change; none is dismissed.
- Every alert is a flaw in a third-party package, not in this repository's code.
- Three matter to the running app: two in `engine.io` and one in `ws`, both inside Socket.IO on the API server.
  Each would let a hostile client exhaust the server's memory or crash it during a live draft.
- The rest are in build, test or documentation tooling that never runs on the server.
- Code scanning is not enabled on the repository, so it has produced no alerts. Secret scanning is enabled and has
  none open.

## How the fixes work

Most affected packages are dependencies of dependencies, which no direct version bump reaches. The root
`package.json` has `pnpm.overrides` that force each vulnerable range to its first patched version. Each selector
matches only the vulnerable range, so unaffected copies are left alone. Remove an override once the package that
pulls it in asks for a patched version itself.

## Alerts

"Reaches the server" means the vulnerable code is loaded by the API in production and can be triggered by a
request.

| #   | Package     | Severity | What the flaw is                                                                     | Reaches the server?                         | Fix    |
| --- | ----------- | -------- | ------------------------------------------------------------------------------------ | ------------------------------------------- | ------ |
| 20  | engine.io   | high     | An error during a WebSocket upgrade isn't handled, so a client can crash the process | **Yes**: Socket.IO, `/drafts`               | 6.6.13 |
| 16  | engine.io   | high     | A client can make the server buffer data until it runs out of memory                 | **Yes**: Socket.IO, `/drafts`               | 6.6.13 |
| 18  | ws          | high     | A client can flood pings and make the server queue unbounded pong replies            | **Yes**: Socket.IO, `/drafts`               | 8.23.0 |
| 21  | glob        | medium   | Cancelling a file search can fail to stop it                                         | No: build and test tooling                  | 14.0.6 |
| 15  | glob        | medium   | Brace patterns in `ignore` options aren't limited, so a crafted pattern is slow      | No: build tooling; no user input reaches it | 14.0.6 |
| 25  | cross-spawn | critical | Command injection when spawning batch files                                          | No: dev tooling, and Windows only           | 7.1.1  |
| 22  | cross-spawn | high     | Command injection when the command isn't a plain program                             | No: dev tooling, and Windows only           | 7.1.1  |
| 17  | cross-spawn | high     | Argument injection via backslashes before a quote                                    | No: dev tooling, and Windows only           | 7.1.1  |
| 19  | minimatch   | medium   | Its escape function can produce a pattern that matches the wrong files               | No: lint and build tooling                  | 11.0.8 |
| 14  | minimatch   | medium   | Some patterns take exponential time                                                  | No: lint and build tooling                  | 11.0.8 |
| 12  | markdown-it | high     | Slow rendering of a crafted link reference                                           | No: documentation linting                   | 14.3.3 |
| 10  | markdown-it | high     | Slow smart-quote processing                                                          | No: documentation linting                   | 14.3.3 |
| 8   | markdown-it | medium   | Slow link detection on large input                                                   | No: documentation linting                   | 14.3.3 |
| 3   | markdown-it | medium   | Slow smart-quote replacement                                                         | No: documentation linting                   | 14.3.3 |
| 11  | markdown-it | low      | Slow inline-HTML parsing                                                             | No: documentation linting                   | 14.3.3 |
| 9   | katex       | low      | Prototype pollution can bypass its trust settings                                    | No: documentation linting                   | 0.18.2 |
| 7   | js-yaml     | high     | Merge keys can force heavy CPU use                                                   | No: lint and test tooling                   | 4.3.2  |
| 6   | js-yaml     | high     | Slow `!!omap` handling                                                               | No: lint and test tooling                   | 4.3.2  |
| 5   | js-yaml     | high     | Chained merge keys are slow                                                          | No: lint and test tooling                   | 4.3.2  |
| 4   | js-yaml     | medium   | Repeated aliases in merge keys are slow                                              | No: lint and test tooling                   | 4.3.2  |
| 2   | uuid        | medium   | Missing bounds check when writing into a caller's buffer                             | No: test containers only                    | 11.1.1 |

Alert #23 (vite, critical) was fixed on main before this change. Alerts #1, #24 and #27 were closed by GitHub
automatically.

## Notes on the larger jumps

- **glob 10 and 13 to 14.** Used by the remark documentation CLI, the test-container archiver and Sentry's bundler
  plugin, which the app does not use. The documentation checks, the build and a direct call through the archiver
  pass on 14.
- **minimatch 9 and 10 to 11.** Used by the TypeScript ESLint parser and glob. Lint, typecheck and build pass.
- **katex 0.16 to 0.18.** Used only by documentation linting; `docs:check` passes.
- **uuid 10 to 11.** Used only by the test containers' Docker client. The API integration tests exercise it.

## Published after the first round

| #   | Package   | Severity | What the flaw is                                        | Reaches the server?                | Fix     |
| --- | --------- | -------- | ------------------------------------------------------- | ---------------------------------- | ------- |
| 29  | parse5    | high     | Bad surrogate pairs in HTML input can tie up the parser | No: jsdom and Vitest in tests only | 8.1.1   |
| 28  | minimatch | low      | A `__proto__` pattern bypasses its cache limits         | No: lint and build tooling         | 11.0.10 |

## After merge

All 21 alerts close once GitHub reads the new lockfile on the default branch. If one stays open, check that
`pnpm-lock.yaml` on main resolves the patched version.
