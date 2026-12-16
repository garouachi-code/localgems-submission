import { useCallback } from 'react'
import { useNavigate } from 'react-router'
import { homeSection } from './paths'

// The same as <SectionLink>, for code that navigates after an action
// (e.g. back to the collection once the gem you were reading is removed).
export function useGoToSection() {
  const navigate = useNavigate()
  return useCallback((section, options) => {
    const { pathname, state } = homeSection(section)
    navigate(pathname, { ...options, state })
  }, [navigate])
}
