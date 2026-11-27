import { useCallback, useState } from 'react'

let nextId = 0

export function useToasts() {
  const [toasts, setToasts] = useState([])

  const showToast = useCallback((message) => {
    const id = nextId++
    setToasts((current) => [...current, { id, message }])
    setTimeout(() => {
      setToasts((current) => current.filter((toast) => toast.id !== id))
    }, 2500)
  }, [])

  return { toasts, showToast }
}
