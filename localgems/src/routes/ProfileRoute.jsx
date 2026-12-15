import { useParams } from 'react-router'
import ProfilePage from '../components/ProfilePage'

// Dynamic route /u/:username: someone's public page. Usernames are stored in
// lower case, so /u/Sara and /u/sara are the same person.
function ProfileRoute(props) {
  const username = useParams().username.toLowerCase()
  return <ProfilePage key={username} username={username} {...props} />
}

export default ProfileRoute
