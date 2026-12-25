/** 设计系统的 7 种导航 / 头像色调，对应 `.ds-tone-*`。 */
export const TONES = ['blue', 'purple', 'green', 'cyan', 'orange', 'pink', 'yellow'] as const

export type Tone = (typeof TONES)[number]

/** 按实体 ID 固定取色，同一成员或组织在各页面颜色一致。 */
export function toneForId(id: number): Tone {
  return TONES[Math.abs(Math.trunc(id)) % TONES.length] ?? 'blue'
}
