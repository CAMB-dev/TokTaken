import tailwindcss from '@tailwindcss/vite'

// https://nuxt.com/docs/api/configuration/nuxt-config
export default defineNuxtConfig({
  compatibilityDate: '2025-07-15',
  ssr: false,
  devtools: { enabled: true },

  modules: ['shadcn-nuxt', '@nuxt/eslint'],

  css: ['~/assets/css/tailwind.css'],

  vite: {
    plugins: [tailwindcss()],
  },

  shadcn: {
    prefix: '',
    componentDir: './app/components/ui',
  },

  components: [
    { path: '~/components/common', pathPrefix: false },
    { path: '~/components/layout', pathPrefix: false },
    { path: '~/components/features', pathPrefix: false },
  ],

  runtimeConfig: {
    public: {
      apiBaseUrl: process.env.NUXT_PUBLIC_API_BASE_URL || 'http://localhost:3333',
    },
  },

  app: {
    head: {
      title: 'TokTaken — Centralized Token Telemetry Platform',
      meta: [
        { name: 'viewport', content: 'width=device-width, initial-scale=1' },
        {
          name: 'description',
          content:
            'Centralized real-time LLM token telemetry and time-series analytics platform for agent harnesses.',
        },
      ],
    },
  },
})
