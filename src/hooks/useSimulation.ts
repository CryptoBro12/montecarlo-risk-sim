import { useEffect, useRef, useState } from 'react'
import { runSimulation } from '../engine/simulation'
import type { SimulationParams, SimulationResult, WorkerRequest, WorkerResponse } from '../types'

interface SimulationState {
  result: SimulationResult | null
  running: boolean
  error: string | null
}

export function useSimulation(params: SimulationParams, debounceMs = 180): SimulationState {
  const [state, setState] = useState<SimulationState>({
    result: null,
    running: true,
    error: null,
  })
  const workerRef = useRef<Worker | null>(null)
  const requestIdRef = useRef(0)

  useEffect(() => {
    try {
      workerRef.current = new Worker(new URL('../engine/worker.ts', import.meta.url), {
        type: 'module',
      })
    } catch {
      workerRef.current = null
    }

    const worker = workerRef.current
    if (!worker) return

    const onMessage = (event: MessageEvent<WorkerResponse>) => {
      const message = event.data
      if (message.requestId !== requestIdRef.current) return
      if (message.type === 'result') {
        setState({ result: message.result, running: false, error: null })
      } else {
        setState((prev) => ({ ...prev, running: false, error: message.message }))
      }
    }

    worker.addEventListener('message', onMessage)
    return () => {
      worker.removeEventListener('message', onMessage)
      worker.terminate()
      workerRef.current = null
    }
  }, [])

  useEffect(() => {
    const handle = window.setTimeout(() => {
      requestIdRef.current += 1
      const requestId = requestIdRef.current
      setState((prev) => ({ ...prev, running: true, error: null }))

      const worker = workerRef.current
      if (worker) {
        const request: WorkerRequest = { type: 'run', requestId, params }
        worker.postMessage(request)
        return
      }

      try {
        const result = runSimulation(params)
        if (requestId === requestIdRef.current) {
          setState({ result, running: false, error: null })
        }
      } catch (error) {
        if (requestId === requestIdRef.current) {
          setState({
            result: null,
            running: false,
            error: error instanceof Error ? error.message : 'Simulation failed',
          })
        }
      }
    }, debounceMs)

    return () => window.clearTimeout(handle)
  }, [params, debounceMs])

  return state
}
