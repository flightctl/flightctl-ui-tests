import { common } from '../views/common'

const DEVICES_API = '**/api/v1/devices*'
const EVENTS_API = '**/api/v1/events*'
const STAGED_SELECTOR = 'status.updateStage=Staged'
const STAGE_TRANSITION = 'Downloading -> Staged'
const STAGE_EVENT_REASON = 'DeviceContentUpdating'
const FAILURE_EVENT_REASON = 'DeviceUpdateFailed'

describe('Device update stages on OpenShift', () => {
  before(() => {
    if (!Cypress.env('stageDeviceId')) {
      throw new Error('STAGE_DEVICE_ID must identify an agent held in ReadyToUpdate on the deployed cluster')
    }
    cy.ensureLoggedIn()
  })

  it('finds a staged device beyond the first unfiltered page with the server filter and matching row label', () => {
    const deviceId = Cypress.env('stageDeviceId')
    cy.intercept('GET', DEVICES_API).as('unfilteredDevices')
    common.navigateTo('Devices')
    cy.wait('@unfilteredDevices').then(deviceIds).should('not.include', deviceId)
    cy.get('@unfilteredDevices').its('response.body.metadata.continue').should('be.a', 'string').and('not.be.empty')

    cy.intercept('GET', DEVICES_API).as('filteredDevices')
    cy.get('button[aria-label="Filter by status"]').click()
    cy.contains('[role="group"][aria-label="Updating stages"] [role="option"]', 'Staged').click()
    cy.wait('@filteredDevices').its('request.url').should('include', encodeURIComponent(STAGED_SELECTOR))
    cy.get('@filteredDevices').then(deviceIds).should('include', deviceId)
    cy.get('@filteredDevices').then(deviceUpdatingReason).should('equal', 'ReadyToUpdate')
    cy.get(`[data-testid="device-name-link-${deviceId}"]`)
      .closest('tr')
      .find('[data-testid^="device-update-status-"]')
      .should('contain', 'Updating')
      .and('contain', 'Staged')
  })

  it('shows the older Downloading to Staged transition in the existing Events tab', () => {
    const deviceId = Cypress.env('stageDeviceId')
    cy.get(`[data-testid="device-name-link-${deviceId}"]`).click()
    cy.get('[data-testid="device-details-tab-events"]').click()
    cy.intercept('GET', EVENTS_API).as('deviceEvents')
    cy.get('[data-testid="events-type-filter-toggle"]').click()
    cy.get('[data-testid="events-filter-option-all-types"]').click()
    cy.wait('@deviceEvents').then(stageTransitionEvent).its('metadata.creationTimestamp').should('not.be.empty')
    cy.get('[data-testid="device-events-list"]').should('contain', STAGE_TRANSITION)
  })

  it('shows a terminal failure event while the current device has no active stage', () => {
    const deviceId = Cypress.env('terminalDeviceId')
    if (!deviceId) {
      throw new Error('TERMINAL_DEVICE_ID must identify an agent with a reported terminal update failure')
    }
    common.navigateTo('Devices')
    cy.get(`[data-testid="device-name-link-${deviceId}"]`).click()
    cy.get('[data-testid="device-details-tab-details"]').click()
    cy.get('#device-status-card').should('contain', 'Out-of-date').and('not.contain', 'Staged')
    cy.get('[data-testid="device-details-tab-events"]').click()
    cy.intercept('GET', EVENTS_API).as('terminalEvents')
    cy.get('[data-testid="events-type-filter-toggle"]').click()
    cy.get('[data-testid="events-filter-option-all-types"]').click()
    cy.wait('@terminalEvents').then(terminalFailureEvent).its('metadata.creationTimestamp').should('not.be.empty')
    cy.get('[data-testid="device-events-list"]').should('contain', 'Device update failed')
  })
})

// deviceIds reads the names returned by the real device-list API request.
function deviceIds(interception) {
  return (interception.response?.body?.items || []).map((device) => device.metadata?.name)
}

// deviceUpdatingReason reads the reported reason for the selected device.
function deviceUpdatingReason(interception) {
  const id = Cypress.env('stageDeviceId')
  const device = (interception.response?.body?.items || []).find((item) => item.metadata?.name === id)
  return device?.status?.conditions?.find((condition) => condition.type === 'Updating')?.reason
}

// stageTransitionEvent returns the accepted stage transition from the event API response.
function stageTransitionEvent(interception) {
  return (interception.response?.body?.items || []).find(
    (event) => event.reason === STAGE_EVENT_REASON && event.message?.includes(STAGE_TRANSITION),
  )
}

// terminalFailureEvent returns the reported failure from the event API response.
function terminalFailureEvent(interception) {
  return (interception.response?.body?.items || []).find((event) => event.reason === FAILURE_EVENT_REASON)
}
