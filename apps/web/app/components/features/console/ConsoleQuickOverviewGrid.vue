<template>
  <section class="space-y-5">
    <div class="grid gap-5 md:grid-cols-2">
      <WorkspaceScopePreviewCard />
      <DeviceReadinessCard />
    </div>

    <div id="storage-status" class="scroll-mt-20">
      <StorageArchitectureCard />
    </div>
  </section>
</template>
