import type { PublicProfileRange, PublicProfileResponse } from '@toktaken/shared'
import QRCode from 'qrcode'
import { buildHeatmapMatrix } from '~/lib/overview-heatmap'
import {
  formatAgentDurationMs,
  formatCompactTokens,
  formatExactNumber,
  formatPercent,
} from '~/lib/telemetry-format'

export const SHARE_POSTER_WIDTH = 1080
export const SHARE_POSTER_HEIGHT = 1620

interface PosterPalette {
  canvas: string
  card: string
  cardMuted: string
  surfaceHigh: string
  ink: string
  inkMuted: string
  outline: string
  primary: string
  primaryContainer: string
  onPrimaryContainer: string
  secondaryContainer: string
  onSecondaryContainer: string
  toneBlue: string
  tonePurple: string
  toneCyan: string
  chart1: string
  chart2: string
  chart3: string
  chart4: string
  chart5: string
  heatmap: [string, string, string, string, string]
  fontFamily: string
}

function readPosterPalette(): PosterPalette {
  const style =
    typeof window !== 'undefined' ? getComputedStyle(document.documentElement) : null
  const get = (name: string, fallback: string) => style?.getPropertyValue(name).trim() || fallback

  const primary = get('--md-sys-color-primary', '#0b57d0')
  const surfaceContainer = get('--md-sys-color-surface-container', '#f0f4f9')
  const primaryContainer = get('--md-sys-color-primary-container', '#d3e3fd')
  const series1Mid = get('--ds-series-1-mid', '#7cacf8')

  return {
    canvas: surfaceContainer,
    card: get('--md-sys-color-surface-container-lowest', '#ffffff'),
    cardMuted: get('--md-sys-color-surface-container-low', '#f8fafd'),
    surfaceHigh: get('--md-sys-color-surface-container-high', '#e9eef6'),
    ink: get('--md-sys-color-on-surface', '#1f1f1f'),
    inkMuted: get('--md-sys-color-on-surface-variant', '#444746'),
    outline: get('--md-sys-color-outline-variant', '#c4c7c5'),
    primary,
    primaryContainer,
    onPrimaryContainer: get('--md-sys-color-on-primary-container', '#041e49'),
    secondaryContainer: get('--md-sys-color-secondary-container', '#c2e7ff'),
    onSecondaryContainer: get('--md-sys-color-on-secondary-container', '#001d35'),
    toneBlue: get('--ds-tone-blue', '#a8c7fa'),
    tonePurple: get('--ds-tone-purple', '#d7c3fb'),
    toneCyan: get('--ds-tone-cyan', '#a4def2'),
    chart1: get('--ds-series-1', '#0b57d0'),
    chart2: get('--ds-series-2', '#e8710a'),
    chart3: get('--ds-series-3', '#129eaf'),
    chart4: get('--ds-series-4', '#e0a100'),
    chart5: get('--ds-series-5', '#e52592'),
    heatmap: [surfaceContainer, primaryContainer, series1Mid, '#3b7ce2', primary],
    fontFamily: get(
      '--md-sys-typescale-font',
      '"Google Sans", "Noto Sans SC", "PingFang SC", system-ui, sans-serif'
    ),
  }
}

export interface SharePosterOptions {
  origin?: string
  isPublic?: boolean
}

function resolvePosterOrigin(origin?: string): string {
  return (
    origin?.replace(/\/+$/, '') ||
    (typeof window !== 'undefined' ? window.location.origin : 'https://toktaken.app')
  )
}

export function buildPublicProfileShareUrl(slug: string, origin?: string): string {
  return `${resolvePosterOrigin(origin)}/u/${encodeURIComponent(slug)}?from=poster`
}

export function buildSharePosterTargetUrl(
  slug: string,
  isPublic: boolean,
  origin?: string
): string {
  if (isPublic) {
    return buildPublicProfileShareUrl(slug, origin)
  }
  return `${resolvePosterOrigin(origin)}/`
}

export function formatPosterRangeBadge(range: PublicProfileRange): string {
  if (range === 'last_7d') return '近 7 天数据名片'
  if (range === 'this_year') return '今年数据名片'
  return '近 30 天数据名片'
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + radius, y)
  ctx.arcTo(x + w, y, x + w, y + h, radius)
  ctx.arcTo(x + w, y + h, x, y + h, radius)
  ctx.arcTo(x, y + h, x, y, radius)
  ctx.arcTo(x, y, x + w, y, radius)
  ctx.closePath()
}

function traceScallopPath(ctx: CanvasRenderingContext2D, cx: number, cy: number, size: number) {
  const n = 10
  const scale = size / 100
  const rm = 46.2 * scale
  const rp = 53.0 * scale
  const rv = 39.4 * scale

  const pts: Array<{
    p: [number, number]
    m1: [number, number]
    v: [number, number]
    m2: [number, number]
  }> = []

  for (let i = 0; i < n; i++) {
    const aPeak = ((i * 36 - 90) * Math.PI) / 180
    const aMid1 = ((i * 36 + 9 - 90) * Math.PI) / 180
    const aVal = ((i * 36 + 18 - 90) * Math.PI) / 180
    const aMid2 = ((i * 36 + 27 - 90) * Math.PI) / 180
    pts.push({
      p: [cx + rp * Math.cos(aPeak), cy + rp * Math.sin(aPeak)],
      m1: [cx + rm * Math.cos(aMid1), cy + rm * Math.sin(aMid1)],
      v: [cx + rv * Math.cos(aVal), cy + rv * Math.sin(aVal)],
      m2: [cx + rm * Math.cos(aMid2), cy + rm * Math.sin(aMid2)],
    })
  }

  const last = pts[n - 1]!
  ctx.beginPath()
  ctx.moveTo(last.m2[0], last.m2[1])
  for (const s of pts) {
    ctx.quadraticCurveTo(s.p[0], s.p[1], s.m1[0], s.m1[1])
    ctx.quadraticCurveTo(s.v[0], s.v[1], s.m2[0], s.m2[1])
  }
  ctx.closePath()
}

function truncateText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
  if (ctx.measureText(text).width <= maxWidth) return text
  const ellipsis = '…'
  let end = text.length
  while (end > 1 && ctx.measureText(text.slice(0, end) + ellipsis).width > maxWidth) {
    end -= 1
  }
  return text.slice(0, end) + ellipsis
}

function loadCorsImage(url: string): Promise<HTMLImageElement | null> {
  return new Promise((resolve) => {
    const img = new Image()
    img.crossOrigin = 'anonymous'
    const timer = window.setTimeout(() => resolve(null), 3500)
    img.onload = () => {
      window.clearTimeout(timer)
      resolve(img)
    }
    img.onerror = () => {
      window.clearTimeout(timer)
      resolve(null)
    }
    img.src = url
  })
}

function drawQrCode(
  ctx: CanvasRenderingContext2D,
  url: string,
  x: number,
  y: number,
  size: number,
  fgColor: string,
  bgColor: string
) {
  const qr = QRCode.create(url, { errorCorrectionLevel: 'M' })
  const count = qr.modules.size
  const quiet = 14
  const innerSize = size - quiet * 2
  const moduleSize = innerSize / count

  drawRoundedRect(ctx, x, y, size, size, 22)
  ctx.fillStyle = bgColor
  ctx.fill()

  ctx.fillStyle = fgColor
  for (let row = 0; row < count; row++) {
    for (let col = 0; col < count; col++) {
      if (qr.modules.get(row, col)) {
        const px = x + quiet + col * moduleSize
        const py = y + quiet + row * moduleSize
        ctx.fillRect(px, py, Math.ceil(moduleSize), Math.ceil(moduleSize))
      }
    }
  }
}

function drawBrandMark(ctx: CanvasRenderingContext2D, x: number, y: number, size: number, p: PosterPalette) {
  drawRoundedRect(ctx, x, y, size, size, size * 0.28)
  ctx.fillStyle = p.primary
  ctx.fill()

  ctx.fillStyle = '#ffffff'
  const barW = size * 0.56
  const barH = size * 0.13
  const stemW = size * 0.15
  const stemH = size * 0.44
  drawRoundedRect(ctx, x + (size - barW) / 2, y + size * 0.23, barW, barH, barH / 2)
  ctx.fill()
  drawRoundedRect(ctx, x + (size - stemW) / 2, y + size * 0.34, stemW, stemH, stemW / 2)
  ctx.fill()
}

function formatMemberSince(iso: string): string | null {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return null
  return `加入于 ${date.getFullYear()} 年 ${date.getMonth() + 1} 月`
}

/**
 * Renders a crisp 1080×1620 (2:3 vertical) shareable developer data poster onto an offscreen
 * HTML5 Canvas, including scalloped user identity, privacy-safe telemetry highlights, mini
 * activity heatmap, and a scannable vector QR code linking to `/u/:slug?from=poster` when
 * public or the platform homepage `/` when private.
 */
export async function renderPublicProfilePosterBlob(
  data: PublicProfileResponse,
  options?: SharePosterOptions
): Promise<{ blob: Blob; dataUrl: string; shareUrl: string }> {
  if (typeof document !== 'undefined' && document.fonts?.ready) {
    await document.fonts.ready
  }

  const p = readPosterPalette()
  const isPublic = options?.isPublic ?? true
  const shareUrl = buildSharePosterTargetUrl(data.profile.personalSlug, isPublic, options?.origin)
  const avatarImg = data.profile.avatarUrl ? await loadCorsImage(data.profile.avatarUrl) : null

  const canvas = document.createElement('canvas')
  canvas.width = SHARE_POSTER_WIDTH
  canvas.height = SHARE_POSTER_HEIGHT
  const ctx = canvas.getContext('2d')
  if (!ctx) {
    throw new Error('Canvas 2D context is unavailable')
  }

  const W = SHARE_POSTER_WIDTH
  const H = SHARE_POSTER_HEIGHT
  const PAD = 64
  const INNER_W = W - PAD * 2

  // 1. Background canvas + subtle radial washes
  ctx.fillStyle = p.canvas
  ctx.fillRect(0, 0, W, H)

  const topGrad = ctx.createRadialGradient(W * 0.88, H * 0.06, 40, W * 0.88, H * 0.06, 560)
  topGrad.addColorStop(0, 'rgba(168, 199, 250, 0.42)')
  topGrad.addColorStop(0.55, 'rgba(215, 195, 251, 0.18)')
  topGrad.addColorStop(1, 'rgba(240, 244, 249, 0)')
  ctx.fillStyle = topGrad
  ctx.fillRect(0, 0, W, H)

  const botGrad = ctx.createRadialGradient(W * 0.1, H * 0.9, 20, W * 0.1, H * 0.9, 480)
  botGrad.addColorStop(0, 'rgba(164, 222, 242, 0.34)')
  botGrad.addColorStop(1, 'rgba(240, 244, 249, 0)')
  ctx.fillStyle = botGrad
  ctx.fillRect(0, 0, W, H)

  // 2. Top Brand Row
  drawBrandMark(ctx, PAD, 64, 46, p)
  ctx.fillStyle = p.ink
  ctx.font = `500 32px ${p.fontFamily}`
  ctx.textBaseline = 'middle'
  ctx.textAlign = 'left'
  ctx.fillText('TokTaken', PAD + 62, 88)

  const rangeBadgeText = formatPosterRangeBadge(data.range)
  ctx.font = `500 22px ${p.fontFamily}`
  const badgeW = ctx.measureText(rangeBadgeText).width + 44
  drawRoundedRect(ctx, W - PAD - badgeW, 65, badgeW, 44, 22)
  ctx.fillStyle = p.card
  ctx.fill()
  ctx.strokeStyle = p.outline
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = p.inkMuted
  ctx.textAlign = 'center'
  ctx.fillText(rangeBadgeText, W - PAD - badgeW / 2, 88)

  // 3. Centered Expressive Scalloped Avatar + Identity
  const avatarCx = W / 2
  const avatarCy = 248
  const avatarSize = 172

  // Decorative flanking soft circles echoing the public profile hero
  const drawAccentDot = (cx: number, cy: number, r: number, color: string) => {
    ctx.beginPath()
    ctx.arc(cx, cy, r, 0, Math.PI * 2)
    ctx.fillStyle = color
    ctx.fill()
  }
  drawAccentDot(avatarCx - 168, avatarCy + 4, 18, p.toneBlue)
  drawAccentDot(avatarCx - 122, avatarCy - 36, 10, p.toneCyan)
  drawAccentDot(avatarCx + 168, avatarCy - 6, 18, p.tonePurple)
  drawAccentDot(avatarCx + 124, avatarCy + 36, 10, p.toneBlue)

  ctx.save()
  traceScallopPath(ctx, avatarCx, avatarCy, avatarSize)
  ctx.clip()
  ctx.fillStyle = p.primaryContainer
  ctx.fillRect(avatarCx - avatarSize / 2, avatarCy - avatarSize / 2, avatarSize, avatarSize)
  if (avatarImg) {
    const scale = Math.max(avatarSize / avatarImg.width, avatarSize / avatarImg.height)
    const dw = avatarImg.width * scale
    const dh = avatarImg.height * scale
    ctx.drawImage(avatarImg, avatarCx - dw / 2, avatarCy - dh / 2, dw, dh)
  } else {
    ctx.fillStyle = p.onPrimaryContainer
    ctx.font = `500 58px ${p.fontFamily}`
    ctx.textAlign = 'center'
    ctx.textBaseline = 'middle'
    ctx.fillText(data.profile.initials, avatarCx, avatarCy + 3)
  }
  ctx.restore()

  // Highlight capsule below avatar
  const streak = data.heatmap.summary.currentStreakDays
  const highlightText =
    streak >= 2
      ? `连续活跃 ${streak} 天`
      : data.topModel?.label
        ? truncateText(ctx, data.topModel.label, 340)
        : 'AI Token 数据名片'
  ctx.font = `500 22px ${p.fontFamily}`
  const hlW = Math.min(420, ctx.measureText(highlightText).width + 44)
  drawRoundedRect(ctx, W / 2 - hlW / 2, 356, hlW, 42, 21)
  ctx.fillStyle = p.card
  ctx.fill()
  ctx.strokeStyle = p.outline
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = p.ink
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(truncateText(ctx, highlightText, hlW - 32), W / 2, 378)

  // Display Name + Handle
  ctx.fillStyle = p.ink
  ctx.font = `400 52px ${p.fontFamily}`
  ctx.fillText(truncateText(ctx, data.profile.displayName, INNER_W), W / 2, 444)

  const since = formatMemberSince(data.profile.memberSince)
  const subLine = since ? `TokTaken 开发者  ·  ${since}` : 'TokTaken 开发者'
  ctx.fillStyle = p.inkMuted
  ctx.font = `400 24px ${p.fontFamily}`
  ctx.fillText(truncateText(ctx, subLine, INNER_W), W / 2, 492)

  // 4. Primary Token Showcase Card
  const card1Y = 538
  const card1H = 264
  drawRoundedRect(ctx, PAD, card1Y, INNER_W, card1H, 32)
  ctx.fillStyle = p.card
  ctx.fill()

  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = p.inkMuted
  ctx.font = `500 24px ${p.fontFamily}`
  ctx.fillText('周期总 Token 消耗', PAD + 40, card1Y + 58)

  // Cache hit rate tonal pill top-right
  const cacheText = `缓存命中率 ${formatPercent(data.summary.cacheHitRate)}`
  ctx.font = `500 22px ${p.fontFamily}`
  const cachePillW = ctx.measureText(cacheText).width + 36
  drawRoundedRect(ctx, PAD + INNER_W - 40 - cachePillW, card1Y + 30, cachePillW, 40, 20)
  ctx.fillStyle = p.secondaryContainer
  ctx.fill()
  ctx.fillStyle = p.onSecondaryContainer
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(cacheText, PAD + INNER_W - 40 - cachePillW / 2, card1Y + 51)

  // Main token figure
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = p.ink
  ctx.font = `400 72px ${p.fontFamily}`
  ctx.fillText(formatCompactTokens(data.summary.totalTokens), PAD + 40, card1Y + 148)

  ctx.fillStyle = p.inkMuted
  ctx.font = `400 24px ${p.fontFamily}`
  ctx.textAlign = 'right'
  ctx.fillText(`${formatExactNumber(data.summary.requestCount)} 次请求`, PAD + INNER_W - 40, card1Y + 144)
  ctx.textAlign = 'left'

  // 5-segment rounded split bar
  const barX = PAD + 40
  const barY = card1Y + 178
  const barW = INNER_W - 80
  const barH = 16
  drawRoundedRect(ctx, barX, barY, barW, barH, 8)
  ctx.fillStyle = p.surfaceHigh
  ctx.fill()

  const segs = [
    { label: '输入', value: data.summary.inputTokens, color: p.chart2 },
    { label: '输出', value: data.summary.normalOutputTokens, color: p.chart3 },
    { label: '思考', value: data.summary.reasoningTokens, color: p.chart5 },
    { label: '缓存读', value: data.summary.cacheReadTokens, color: p.chart1 },
    { label: '缓存写', value: data.summary.cacheWriteTokens, color: p.chart4 },
  ]
  const segTotal = segs.reduce((s, item) => s + Math.max(0, item.value), 0)
  if (segTotal > 0) {
    ctx.save()
    drawRoundedRect(ctx, barX, barY, barW, barH, 8)
    ctx.clip()
    let cursor = barX
    for (const seg of segs) {
      if (seg.value <= 0) continue
      const sw = Math.max(4, (seg.value / segTotal) * barW)
      ctx.fillStyle = seg.color
      ctx.fillRect(cursor, barY, sw, barH)
      cursor += sw + 2
    }
    ctx.restore()
  }

  // Split bar legend
  let legX = barX
  const legY = card1Y + 228
  ctx.font = `400 20px ${p.fontFamily}`
  ctx.textBaseline = 'middle'
  for (const seg of segs) {
    ctx.beginPath()
    ctx.arc(legX + 6, legY, 6, 0, Math.PI * 2)
    ctx.fillStyle = seg.color
    ctx.fill()
    ctx.fillStyle = p.inkMuted
    const itemText = `${seg.label} ${formatCompactTokens(seg.value)}`
    ctx.fillText(itemText, legX + 18, legY)
    legX += ctx.measureText(itemText).width + 38
    if (legX > barX + barW - 110) break
  }

  // 5. 3-Column KPI Strip
  const kpiY = 826
  const kpiH = 176
  const kpiGap = 20
  const kpiW = (INNER_W - kpiGap * 2) / 3
  const kpiItems = [
    {
      title: 'Agent 运行时长',
      value:
        data.summary.totalTurnDurationMs > 0
          ? formatAgentDurationMs(data.summary.totalTurnDurationMs)
          : '—',
      sub: `${formatExactNumber(data.summary.turnCount)} 轮对话`,
    },
    {
      title: '过去一年活跃',
      value: `${formatExactNumber(data.heatmap.summary.activeDays)} 天`,
      sub: `最长连续 ${formatExactNumber(data.heatmap.summary.longestStreakDays)} 天`,
    },
    {
      title: '思考 Token 占比',
      value: data.summary.outputTokens > 0 ? formatPercent(data.summary.reasoningShare) : '—',
      sub: `${data.summary.activeModelCount} 模型 · ${data.summary.activeHarnessCount} 工具`,
    },
  ]

  kpiItems.forEach((item, idx) => {
    const x = PAD + idx * (kpiW + kpiGap)
    drawRoundedRect(ctx, x, kpiY, kpiW, kpiH, 28)
    ctx.fillStyle = p.card
    ctx.fill()

    ctx.textAlign = 'left'
    ctx.textBaseline = 'alphabetic'
    ctx.fillStyle = p.inkMuted
    ctx.font = `500 22px ${p.fontFamily}`
    ctx.fillText(item.title, x + 28, kpiY + 48)

    ctx.fillStyle = p.ink
    ctx.font = `400 40px ${p.fontFamily}`
    ctx.fillText(truncateText(ctx, item.value, kpiW - 56), x + 28, kpiY + 108)

    ctx.fillStyle = p.inkMuted
    ctx.font = `400 20px ${p.fontFamily}`
    ctx.fillText(truncateText(ctx, item.sub, kpiW - 56), x + 28, kpiY + 148)
  })

  // 6. Mini Activity Heatmap + Primary Stack Card
  const midY = 1026
  const midH = 228
  drawRoundedRect(ctx, PAD, midY, INNER_W, midH, 32)
  ctx.fillStyle = p.card
  ctx.fill()

  // Left: Trailing 20-week mini heatmap
  const hmX = PAD + 36
  const hmY = midY + 72
  ctx.fillStyle = p.inkMuted
  ctx.font = `500 22px ${p.fontFamily}`
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillText('近期活跃节律（近 20 周）', hmX, midY + 46)

  const recentDays = data.heatmap.days.slice(-140)
  const matrix = buildHeatmapMatrix(recentDays, { showCost: false })
  const cols = Math.min(20, matrix.columnCount)
  const colOffset = Math.max(0, matrix.columnCount - cols)
  const cell = 14
  const gap = 4
  for (let r = 0; r < 7; r++) {
    for (let c = 0; c < cols; c++) {
      const entry = matrix.rows[r]?.[c + colOffset]
      const level = entry?.level ?? 0
      drawRoundedRect(ctx, hmX + c * (cell + gap), hmY + r * (cell + gap), cell, cell, 3.5)
      ctx.fillStyle = p.heatmap[level] ?? p.heatmap[0]
      ctx.fill()
    }
  }

  // Right: Primary Model & Primary Harness
  const stackX = PAD + 448
  const stackW = INNER_W - 448 - 36
  ctx.fillStyle = p.inkMuted
  ctx.font = `500 22px ${p.fontFamily}`
  ctx.fillText('常用技术栈', stackX, midY + 46)

  const drawStackBox = (y: number, label: string, name: string, share: string) => {
    drawRoundedRect(ctx, stackX, y, stackW, 64, 18)
    ctx.fillStyle = p.cardMuted
    ctx.fill()
    ctx.fillStyle = p.inkMuted
    ctx.font = `400 18px ${p.fontFamily}`
    ctx.textBaseline = 'middle'
    ctx.textAlign = 'left'
    ctx.fillText(label, stackX + 18, y + 22)

    ctx.fillStyle = p.ink
    ctx.font = `500 22px ${p.fontFamily}`
    ctx.fillText(truncateText(ctx, name, stackW - 110), stackX + 18, y + 46)

    if (share) {
      ctx.fillStyle = p.primary
      ctx.font = `500 20px ${p.fontFamily}`
      ctx.textAlign = 'right'
      ctx.fillText(share, stackX + stackW - 18, y + 36)
      ctx.textAlign = 'left'
    }
  }

  drawStackBox(
    midY + 66,
    '主力模型',
    data.topModel?.label ?? '暂无记录',
    data.topModel ? formatPercent(data.topModel.tokenShare) : ''
  )
  drawStackBox(
    midY + 142,
    '主力工具',
    data.topHarness?.label ?? '暂无记录',
    data.topHarness ? formatPercent(data.topHarness.tokenShare) : ''
  )

  // 7. Bottom QR & Referral Card
  const qrCardY = 1280
  const qrCardH = 276
  drawRoundedRect(ctx, PAD, qrCardY, INNER_W, qrCardH, 36)
  ctx.fillStyle = p.card
  ctx.fill()

  const qrSize = 204
  const qrX = PAD + INNER_W - 36 - qrSize
  const qrY = qrCardY + (qrCardH - qrSize) / 2
  drawQrCode(ctx, shareUrl, qrX, qrY, qrSize, p.ink, p.cardMuted)

  const textX = PAD + 40
  const textMaxW = qrX - textX - 32
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'

  ctx.fillStyle = p.primary
  ctx.font = `500 22px ${p.fontFamily}`
  ctx.fillText(isPublic ? '扫码查看完整公开数据' : '扫码访问 TokTaken 官网', textX, qrCardY + 72)

  ctx.fillStyle = p.ink
  ctx.font = `500 32px ${p.fontFamily}`
  ctx.fillText(
    truncateText(
      ctx,
      isPublic ? '查看完整 AI 用量主页' : '记录你的 AI Token 用量与模型偏好',
      textMaxW
    ),
    textX,
    qrCardY + 122
  )

  ctx.fillStyle = p.inkMuted
  ctx.font = `400 22px ${p.fontFamily}`
  ctx.fillText(
    truncateText(ctx, '追踪你的 Claude Code / Cursor / Codex 消耗', textMaxW),
    textX,
    qrCardY + 168
  )
  ctx.fillText(
    truncateText(
      ctx,
      isPublic ? '免费注册，1 分钟生成同款分享图' : '免费接入设备，1 分钟生成专属分享图',
      textMaxW
    ),
    textX,
    qrCardY + 202
  )

  const displayHost = shareUrl
    .replace(/^https?:\/\//, '')
    .replace(/\?.*$/, '')
    .replace(/\/+$/, '')
  ctx.fillStyle = p.inkMuted
  ctx.font = `400 18px ${p.fontFamily}`
  ctx.fillText(truncateText(ctx, displayHost, textMaxW), textX, qrCardY + 244)

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result)
      else reject(new Error('Failed to export share poster PNG'))
    }, 'image/png')
  })

  const dataUrl = canvas.toDataURL('image/png')
  return { blob, dataUrl, shareUrl }
}
