import Wordmark from './Wordmark'

function Footer() {
  return (
    <footer className="site-footer">
      <Wordmark size="footer" as="p" />
      <p className="site-footer-line">Hidden spots, shared by the people who actually go there.</p>
      <p className="site-footer-small">© 2026 LocalGems · Made by locals, for the curious</p>
    </footer>
  )
}

export default Footer
