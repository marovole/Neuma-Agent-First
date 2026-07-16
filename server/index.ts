import 'dotenv/config'
import express from 'express'
import path from 'node:path'
import { ZodError } from 'zod'
import { chatRequestSchema } from './contracts.js'
import { runChat } from './chat-service.js'
import { listModelSummaries } from './model-registry.js'
import { PROMPT_VERSION } from './prompt-compiler.js'

const app = express()
const port = Number(process.env.PORT ?? 8787)

app.disable('x-powered-by')
app.use(express.json({ limit: '1mb' }))

app.get('/api/health', (_request, response) => {
  response.json({ status: 'ok', promptVersion: PROMPT_VERSION })
})

app.get('/api/models', async (_request, response, next) => {
  try {
    response.json({ models: await listModelSummaries() })
  } catch (error) {
    next(error)
  }
})

app.post('/api/chat', async (request, response, next) => {
  try {
    const input = chatRequestSchema.parse(request.body)
    response.json(await runChat(input))
  } catch (error) {
    next(error)
  }
})

const webDirectory = path.join(process.cwd(), 'dist')
app.use(express.static(webDirectory))
app.get('*path', (_request, response) => {
  response.sendFile(path.join(webDirectory, 'index.html'))
})

app.use(
  (
    error: unknown,
    _request: express.Request,
    response: express.Response,
    _next: express.NextFunction,
  ) => {
    if (error instanceof ZodError) {
      response.status(400).json({
        error: 'Invalid request.',
        details: error.issues.map((issue) => issue.message),
      })
      return
    }

    const message = error instanceof Error ? error.message : 'Unknown error.'
    response.status(500).json({ error: message })
  },
)

app.listen(port, () => {
  process.stdout.write(`Neuma Agent First API listening on http://localhost:${port}\n`)
})
