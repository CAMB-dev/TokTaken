<template>
  <div class="flex min-h-screen bg-background text-foreground">
    <AppSidebar />
    <div class="flex min-w-0 flex-1 flex-col">
      <AppTopbar />
      <main class="mx-auto w-full max-w-6xl flex-1 px-6 py-8">
        <slot />
      </main>
    </div>
  </div>
</template>
