import { useCallback, useState, type Dispatch, type SetStateAction } from 'react'

export function useLocalStorage<T>(
  key: string,
  initialValue: T,
): [T, Dispatch<SetStateAction<T>>] {
  const [value, setValue] = useState<T>(() => {
    try {
      const stored = window.localStorage.getItem(key)
      return stored ? (JSON.parse(stored) as T) : initialValue
    } catch {
      return initialValue
    }
  })

  const persist: Dispatch<SetStateAction<T>> = useCallback(
    (nextValue) => {
      setValue((previous) => {
        const resolved =
          typeof nextValue === 'function'
            ? (nextValue as (current: T) => T)(previous)
            : nextValue
        window.localStorage.setItem(key, JSON.stringify(resolved))
        return resolved
      })
    },
    [key],
  )

  return [value, persist]
}
