import { Navigate, Outlet, useLocation } from 'react-router'

// Route protection. Wrap routes that need an account (or a moderator):
//
//   <Route element={<RequireAuth user={user} isReady={isReady} />}>
//     <Route path="/account" element={<AccountPage />} />
//   </Route>
//
// It works as a layout route (renders the matched child through <Outlet />)
// or around a single element as children.
//
//   - while we're still asking the server who is signed in (isReady false),
//     show `fallback` (a skeleton) instead of redirecting a member by mistake
//   - nobody signed in: redirect to the home page. The location they wanted
//     travels along in `state.from`, so App can open the sign-in window and
//     send them back there once they've signed in.
//   - signed in but not a moderator (role="admin"): redirect home with a
//     `notice` that App shows as a toast.
//
// The server checks every request again; this only decides what the browser shows.
function ProtectedRoute({ user, isReady, role, reason, fallback = null, children }) {
  const location = useLocation()

  if (!isReady) return fallback

  if (!user) {
    return <Navigate to="/" replace state={{ from: location, signIn: true, reason }} />
  }

  if (role === 'admin' && !user.isAdmin) {
    return <Navigate to="/" replace state={{ notice: 'Only moderators can open that page' }} />
  }

  return children ?? <Outlet />
}

// Any signed-in member.
export function RequireAuth(props) {
  return <ProtectedRoute reason="Sign in to open that page." {...props} />
}

// Moderators only (accounts made admin with `npm run make-admin`).
export function RequireAdmin(props) {
  return <ProtectedRoute reason="Sign in to review reports." {...props} role="admin" />
}
