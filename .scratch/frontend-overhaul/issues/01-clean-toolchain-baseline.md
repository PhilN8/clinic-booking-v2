# 01: Clean toolchain baseline

**What to build:** Bring the frontend toolchain to a clean baseline: replace deprecated React 19 `FormEvent` handler annotations with the proper `SubmitEvent` type, stop the formatter from touching installed/generated files, fix the pre-existing formatting drift, and make CI enforce the formatting/lint check alongside typechecking and builds. No user-facing behavior changes.

**Blocked by:** None (can start immediately)

**Status:** done

- [x] All deprecated React `FormEvent` handler annotations are replaced with `SubmitEvent` matching React 19's `onSubmit` typing
- [x] Installed skill files, the skills lockfile, and the generated OpenAPI spec (plus generated build/storage paths) are excluded by the formatter ignore patterns
- [x] Pre-existing formatting failures are fixed in a dedicated chore commit by normalizing line endings (LF via `.gitattributes`) alongside the ignore patterns
- [x] CI runs `npm run check` alongside the existing typecheck and build steps
- [x] `npm run check`, `npm run types:check`, `npm run build`, `go vet ./...`, and `go test ./...` pass
- [x] Work is committed on the branch as a focused commit with this ticket updated
