<script setup lang="ts">
const layers = [
  {
    scope: 'apps/web',
    stack: 'Nuxt 4 SPA · shadcn-vue · TanStack Query',
    summary:
      'Client-only analytics console (ssr: false) with 4-tier atomic/common/layout/feature component decomposition.',
  },
  {
    scope: 'apps/api',
    stack: 'AdonisJS 7 · Lucid PG · Pluggable OLAP',
    summary:
      'Layered backend (Controller -> Validator -> Service -> Repository / TelemetryStoreContract) ready for Apache Doris swap.',
  },
  {
    scope: 'packages/shared',
    stack: 'TypeScript Contracts',
    summary:
      'Framework-agnostic canonical per-request/per-turn telemetry event schemas, query specs, and API response envelopes.',
  },
] as const
</script>

<template>
  <SectionPanel
    title="Monorepo Foundation"
    description="Initialized workspace boundaries and architectural conventions codified in AGENTS.md."
  >
    <div class="grid gap-3">
      <ArchitectureLayerItem
        v-for="layer in layers"
        :key="layer.scope"
        :scope="layer.scope"
        :stack="layer.stack"
        :summary="layer.summary"
      />
    </div>
  </SectionPanel>
</template>
