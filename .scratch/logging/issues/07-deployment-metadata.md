# 07: Deployment metadata on every event

**What to build:** An event can be tied to the build that produced it. Every request event records the service name, the environment, the commit that is deployed, and the region serving it, whenever the hosting platform supplies them. When a value is absent — as it is in local development — the field is omitted entirely rather than emitted empty, so local events stay clean and no query has to special-case blank values. The values are read once at startup through the application's existing service container, which is the component that already has correct access to the environment; the container image build is unchanged and no linker flag injection is introduced. Verifiable by setting the variables and observing the fields appear on the next request.

**Blocked by:** 03: One JSON event per request

**Status:** ready-for-agent

- [ ] Events record service name, environment, commit, and region when the platform provides them
- [ ] Fields are absent, not empty, when a value is not provided
- [ ] Values are read once at startup rather than per request
- [ ] The container image and build configuration are unchanged
- [ ] Existing tests pass with the variables unset, and a test proves the fields appear when they are set
