export interface TabIndicatorRect {
  left: number
  width: number
}

export interface TabIndicatorContainerMetrics extends TabIndicatorRect {
  borderLeft?: number
  scrollLeft?: number
}

export interface TabIndicatorInset {
  left: number
  right: number
}

export type TabIndicatorInsetMode = 'auto' | 'padding' | 'none' | number

export interface TabIndicatorGeometry {
  x: number
  width: number
}

export type TabIndicatorKey = string | number | null | undefined
export type TabIndicatorUpdateReason = 'mount' | 'change' | 'layout'

export interface TabIndicatorState {
  ready: boolean
  visible: boolean
  animated: boolean
  x: number
  width: number
  activeIdentity: unknown
  groupKey: TabIndicatorKey
}

const GEOMETRY_EPSILON = 0.01

function toFiniteNumber(value: number | undefined): number {
  return typeof value === 'number' && Number.isFinite(value) ? value : 0
}

function roundSubpixel(value: number): number {
  return Math.round(value * 100) / 100
}

/** 计算页签指示条相对于容器 padding box 左边缘的水平位移与宽度。 */
export function computeTabIndicatorGeometry(
  container: TabIndicatorContainerMetrics,
  activeTab: TabIndicatorRect,
  inset: TabIndicatorInset = { left: 0, right: 0 }
): TabIndicatorGeometry {
  const borderLeft = toFiniteNumber(container.borderLeft)
  const scrollLeft = toFiniteNumber(container.scrollLeft)
  const insetLeft = Math.max(0, toFiniteNumber(inset.left))
  const insetRight = Math.max(0, toFiniteNumber(inset.right))

  const tabLeft = activeTab.left - container.left - borderLeft + scrollLeft
  const x = tabLeft + insetLeft
  const width = Math.max(0, activeTab.width - insetLeft - insetRight)

  return {
    x: roundSubpixel(x),
    width: roundSubpixel(width),
  }
}

export function resolveTabIndicatorInset(
  container: HTMLElement,
  activeTab: HTMLElement,
  mode: TabIndicatorInsetMode
): TabIndicatorInset {
  if (typeof mode === 'number') {
    return { left: mode, right: mode }
  }
  if (mode === 'none') {
    return { left: 0, right: 0 }
  }
  if (mode === 'auto' && container.classList.contains('ds-tabs--secondary')) {
    return { left: 0, right: 0 }
  }
  const style = window.getComputedStyle(activeTab)
  return {
    left: Number.parseFloat(style.paddingLeft) || 0,
    right: Number.parseFloat(style.paddingRight) || 0,
  }
}

export function measureActiveTabGeometry(
  container: HTMLElement,
  activeTab: HTMLElement,
  insetMode: TabIndicatorInsetMode
): TabIndicatorGeometry {
  const containerRect = container.getBoundingClientRect()
  const activeRect = activeTab.getBoundingClientRect()
  const containerStyle = window.getComputedStyle(container)
  return computeTabIndicatorGeometry(
    {
      left: containerRect.left,
      width: containerRect.width,
      borderLeft: Number.parseFloat(containerStyle.borderLeftWidth) || 0,
      scrollLeft: container.scrollLeft,
    },
    { left: activeRect.left, width: activeRect.width },
    resolveTabIndicatorInset(container, activeTab, insetMode)
  )
}

export function createTabIndicatorState(): TabIndicatorState {
  return {
    ready: false,
    visible: false,
    animated: false,
    x: 0,
    width: 0,
    activeIdentity: undefined,
    groupKey: undefined,
  }
}

/**
 * 决策页签指示条的新状态：
 * - 首次挂载、切换页签组、从无激活项恢复、或尺寸变化时直接定位（不平移）
 * - 同一页签组内切换激活项且几何发生变化时启用平移动画
 * - 布局重测若几何未变，则保留当前状态不打断进行中的动画
 */
export function resolveTabIndicatorUpdate(
  prev: TabIndicatorState,
  input: {
    geometry: TabIndicatorGeometry | null
    activeIdentity: unknown
    groupKey: TabIndicatorKey
    reason: TabIndicatorUpdateReason
  }
): TabIndicatorState {
  const { geometry, activeIdentity, groupKey, reason } = input

  if (!geometry) {
    return {
      ready: prev.ready,
      visible: false,
      animated: false,
      x: prev.x,
      width: prev.width,
      activeIdentity,
      groupKey,
    }
  }

  const sameGroup = Object.is(prev.groupKey, groupKey)
  const activeChanged = !Object.is(prev.activeIdentity, activeIdentity)
  const geometryChanged =
    Math.abs(prev.x - geometry.x) > GEOMETRY_EPSILON ||
    Math.abs(prev.width - geometry.width) > GEOMETRY_EPSILON

  if (
    reason === 'layout' &&
    prev.ready &&
    prev.visible &&
    sameGroup &&
    !activeChanged &&
    !geometryChanged
  ) {
    return prev
  }

  const shouldAnimate =
    reason === 'change' &&
    prev.ready &&
    prev.visible &&
    sameGroup &&
    activeChanged &&
    geometryChanged

  return {
    ready: true,
    visible: true,
    animated: shouldAnimate,
    x: geometry.x,
    width: geometry.width,
    activeIdentity,
    groupKey,
  }
}
