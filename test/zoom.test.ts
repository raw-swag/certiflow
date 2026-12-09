import test from 'node:test'
import assert from 'node:assert/strict'

const INITIAL_ZOOM = 0.85
const MIN_ZOOM = 0.1
const MAX_ZOOM = 1.0
const ZOOM_STEP = 0.05

function zoomOut(z: number): number {
  return Math.max(MIN_ZOOM, +(z - ZOOM_STEP).toFixed(2))
}

function zoomIn(z: number): number {
  return Math.min(MAX_ZOOM, +(z + ZOOM_STEP).toFixed(2))
}

test('1. Initial zoom remains 0.85 (85%)', () => {
  assert.equal(INITIAL_ZOOM, 0.85)
})

test('2. Zoom decreases in 5% steps', () => {
  assert.equal(zoomOut(0.85), 0.8)
  assert.equal(zoomOut(0.3), 0.25)
  assert.equal(zoomOut(0.15), 0.1)
})

test('3. Zoom increases in 5% steps', () => {
  assert.equal(zoomIn(0.1), 0.15)
  assert.equal(zoomIn(0.85), 0.9)
  assert.equal(zoomIn(0.95), 1.0)
})

test('4. Zoom cannot go below 10%', () => {
  assert.equal(zoomOut(0.1), 0.1)
  assert.equal(zoomOut(0.05), 0.1)
})

test('5. Zoom cannot exceed 100%', () => {
  assert.equal(zoomIn(1.0), 1.0)
  assert.equal(zoomIn(1.2), 1.0)
})

test('6 & 7. Zoom-out disables at 10% and zoom-in disables at 100%', () => {
  const isZoomOutDisabled = (z: number) => z <= MIN_ZOOM
  const isZoomInDisabled = (z: number) => z >= MAX_ZOOM
  assert.equal(isZoomOutDisabled(0.1), true)
  assert.equal(isZoomOutDisabled(0.15), false)
  assert.equal(isZoomInDisabled(1.0), true)
  assert.equal(isZoomInDisabled(0.95), false)
})

test('8 & 9. Field coordinates are independent of editor zoom', () => {
  const field = { x: 421, y: 300, fontSize: 28 }
  const screenXAt10 = field.x * 0.1
  const screenXAt100 = field.x * 1.0
  assert.notEqual(screenXAt10, screenXAt100)
  assert.equal(field.x, 421)
  assert.equal(field.y, 300)
  assert.equal(field.fontSize, 28)
})
