# Update-stage OpenShift journey (draft)

`update-stages.cy.js` exercises the deployed UI and its real device/event API responses. It never intercepts a request with a mock response.

Before running, provision two test devices on the same OpenShift deployment:

- `STAGE_DEVICE_ID`: a real agent held in `ReadyToUpdate` by update policy, after a reported `Preparing` state. Its `Downloading -> Staged` event must be retained. Put this device beyond the first unfiltered UI page, with other devices ahead of it.
- `TERMINAL_DEVICE_ID`: a real agent that reported an update failure and is now `OutOfDate`, with a `DeviceUpdateFailed` event.

Export the usual `OPENSHIFT_HOST`, `OPENSHIFT_AUTH`, and login variables from this repository's README, plus the two device IDs. Run `npx cypress run --spec e2e/update-stages.cy.js` from the `cypress/` directory.

The fixture lifecycle is not yet wired to the Flight Control Go agent E2E suite. This PR stays in draft until the same OCP run provisions the fixtures, runs the browser journey before cleanup, and records the deployed backend, agent, CLI, and UI revisions. The Go E2E PRs cover live status, CLI, server selectors, and event API/CLI; this browser spec checks the UI against real API responses.
