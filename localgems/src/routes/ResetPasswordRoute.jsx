import { useEffect, useState } from 'react'
import { useNavigate, useSearchParams } from 'react-router'
import ResetPasswordPage from '../components/ResetPasswordPage'

// /reset-password?token=… is where the link in a password-reset email lands
// (the server builds it as <app>/#/reset-password?token=…).
// The token is kept in memory and taken out of the address bar straight away,
// so it doesn't sit in the browser's history.
function ResetPasswordRoute(props) {
  const [searchParams] = useSearchParams()
  const navigate = useNavigate()
  const tokenInUrl = searchParams.get('token')
  const [token, setToken] = useState(tokenInUrl)

  // opening a second reset link while this page is open: use the newer token
  if (tokenInUrl && tokenInUrl !== token) setToken(tokenInUrl)

  useEffect(() => {
    if (tokenInUrl) navigate('/reset-password', { replace: true })
  }, [tokenInUrl, navigate])

  return <ResetPasswordPage key={token ?? 'none'} token={token} {...props} />
}

export default ResetPasswordRoute
