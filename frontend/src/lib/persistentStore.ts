import { useSyncExternalStore } from 'react'

export interface Store<T> {
  get(): T
  set(next: T | ((current: T) => T)): void
  subscribe(listener: () => void): () => void
}

/** A small value kept in localStorage and in sync between open tabs. */
export function createPersistentStore<T>(name: string, initial: T): Store<T> {
  const listeners = new Set<() => void>()
  let raw: string | null | undefined
  let value = initial

  // Always re-reads storage, so a tab never acts on a value another tab has already changed.
  const get = () => {
    const stored = localStorage.getItem(name)
    if (stored !== raw) {
      raw = stored
      try {
        value = stored === null ? initial : (JSON.parse(stored) as T)
      } catch {
        value = initial
      }
    }
    return value
  }

  const notify = () => listeners.forEach((listener) => listener())

  if (typeof window !== 'undefined') {
    window.addEventListener('storage', (event) => {
      if (event.key === name || event.key === null) notify()
    })
  }

  return {
    get,
    set(next) {
      const resolved = typeof next === 'function' ? (next as (current: T) => T)(get()) : next
      localStorage.setItem(name, JSON.stringify(resolved))
      notify()
    },
    subscribe(listener) {
      listeners.add(listener)
      return () => listeners.delete(listener)
    },
  }
}

export const useStore = <T,>(store: Store<T>): T => useSyncExternalStore(store.subscribe, store.get)
