import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import { handle } from './server/handler'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, process.cwd(), '')
  for (const key of [
    'OPENROUTER_API_KEY',
    'AFTERTONE_READER',
    'AFTERTONE_WRITER',
    'STYTCH_PROJECT_ID',
    'STYTCH_SECRET',
  ])
    if (!process.env[key] && env[key]) process.env[key] = env[key]
  return {
    plugins: [
      react(),
      {
        name: 'aftertone-api',
        configureServer(server) {
          server.middlewares.use((req, res, next) => {
            if (req.url?.startsWith('/api/')) void handle(req, res, true)
            else next()
          })
        },
      },
    ],
  }
})
