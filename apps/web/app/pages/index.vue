<script setup lang="ts">
import { computed } from 'vue'
import { Badge } from '~/components/ui/badge'
import { useHealthQuery } from '~/composables/queries/useHealthQuery'

const { data, isLoading } = useHealthQuery()

const activeDriver = computed(() => data.value?.telemetryDriver ?? 'postgres')
</script>

<template>
  <div class="space-y-6">
    <PageHeader
      title="TokTaken Control Console"
      description="Centralized real-time LLM token telemetry platform for per-turn and per-request harness reporting."
    >
      <template #actions>
        <Badge variant="secondary" class="font-mono">SPA · No SSR</Badge>
      </template>
    </PageHeader>

    <section class="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
      <MetricTile
        label="Telemetry Driver"
        :value="activeDriver"
        caption="Configured via TELEMETRY_STORE_DRIVER"
        :loading="isLoading"
      />
      <MetricTile
        label="Granularity"
        value="Turn + Req"
        caption="Real-time batch harness ingestion"
      />
      <MetricTile
        label="Control Plane"
        value="PostgreSQL"
        caption="AdonisJS Lucid ORM"
      />
      <MetricTile
        label="OLAP Swap Target"
        value="Apache Doris"
        caption="Zero-service-change adapter port"
      />
    </section>

    <section class="grid gap-6 lg:grid-cols-2">
      <StorageArchitectureCard />
      <ArchitectureOverviewCard />
    </section>
  </div>
</template>
