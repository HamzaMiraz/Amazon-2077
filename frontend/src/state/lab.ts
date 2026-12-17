import { useSyncExternalStore } from 'react'
import { type LogEntry, onOrderRequest } from '../lib/api'

interface LabState {
  open: boolean
  slowNetwork: boolean
  dropNextResponse: boolean
  log: LogEntry[]
}

let state: LabState = { open: false, slowNetwork: false, dropNextResponse: false, log: [] }
const listeners = new Set<() => void>()

export const lab = {
  get: () => state,
  set(patch: Partial<LabState>) {
    state = { ...state, ...patch }
    listeners.forEach((listener) => listener())
  },
  subscribe(listener: () => void) {
    listeners.add(listener)
    return () => void listeners.delete(listener)
  },
}

onOrderRequest((entry) => lab.set({ log: [entry, ...state.log].slice(0, 60) }))

export const useLab = () => useSyncExternalStore(lab.subscribe, lab.get)
