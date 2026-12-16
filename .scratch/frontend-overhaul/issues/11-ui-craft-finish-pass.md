# 11: `ui-craft` finish pass

**What to build:** Install the `educlopez/ui-craft` skill into the repo's skill configuration and use it as the end-of-work quality gate. Record the agreed design decisions in a concise `.ui-craft/brief.md` and `.ui-craft/tokens.md` (slate/sky + Instrument Sans light theme, restrained motion, admin density), run the critique/harden/polish checklist and the diff-scoped anti-slop detector against changed frontend files, fix genuine findings, and verify the complete suite before the final commit.

**Blocked by:** 10 (Shared layout + consistency pass)

**Status:** ready-for-agent

- [ ] `educlopez/ui-craft` skill installed into repo skills configuration with lockfile updated
- [ ] `.ui-craft/brief.md` and `.ui-craft/tokens.md` capture brand/tokens/knobs (CRAFT_LEVEL 7, MOTION_INTENSITY 3, DENSITY 7 admin / ~4 public, DESIGN_VARIANCE 4)
- [ ] Critique/harden/polish checklist run with genuine findings fixed (no mid-build rebrand)
- [ ] `npx ui-craft-detect ./resources/js --scope changed` run and findings addressed or documented
- [ ] Full verification passes: `gofmt`, `go vet ./...`, `go test ./...`, `npm run check`, `npm run types:check`, `npm run test`, `npm run build`
- [ ] Work is committed on the branch as a focused commit with this ticket updated
