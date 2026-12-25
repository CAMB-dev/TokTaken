<template>
  <div class="flex min-h-full flex-col bg-background">
    <PublicHeader />
    <main class="flex-1">
      <slot />
    </main>
    <PublicFooter />
  </div>
</template>
