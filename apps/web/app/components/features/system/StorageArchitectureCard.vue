<script setup lang="ts">
import { RefreshCw } from '@lucide/vue'
import { Button } from '~/components/ui/button'
import { useHealthQuery } from '~/composables/queries/useHealthQuery'

const { data, isFetching, refetch } = useHealthQuery()
</script>

<template>
  <SectionPanel
    title="Dual Data-Plane Storage Status"
    description="Control plane runs on PostgreSQL; high-volume time-series telemetry is isolated behind TelemetryStoreContract for PostgreSQL/TimescaleDB today and Apache Doris tomorrow."
  >
    <div class="space-y-3">
      <DependencyStatusRow
        name="Control-Plane Database"
        role="PostgreSQL (Lucid ORM) — projects, harnesses, keys, pricing"
        :dependency="data?.dependencies.database"
      />
      <DependencyStatusRow
        name="Pluggable Telemetry Store"
        role="Time-series & OLAP engine — per-request and per-turn token streams"
        :dependency="data?.dependencies.telemetryStore"
      />
      <div class="flex justify-end pt-1">
        <Button variant="outline" size="sm" :disabled="isFetching" @click="refetch()">
          <RefreshCw :class="['size-3.5', isFetching ? 'animate-spin' : '']" />
          <span>Refresh Status</span>
        </Button>
      </div>
    </div>
  </SectionPanel>
</template>
