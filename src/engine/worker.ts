import type { WorkerRequest, WorkerResponse } from '../types'
import { runSimulation } from './simulation'

self.onmessage = (event: MessageEvent<WorkerRequest>) => {
  const message = event.data
  if (message.type !== 'run') return

  try {
    const result = runSimulation(message.params)
    const response: WorkerResponse = {
      type: 'result',
      requestId: message.requestId,
      result,
    }
    self.postMessage(response)
  } catch (error) {
    const response: WorkerResponse = {
      type: 'error',
      requestId: message.requestId,
      message: error instanceof Error ? error.message : 'Simulation failed',
    }
    self.postMessage(response)
  }
}
