// The LocalGems logo: just the name, handwritten in gold script.
// size: 'header' | 'footer' | 'modal' | 'hero'
function Wordmark({ size = 'header', as: Tag = 'span' }) {
  return <Tag className={`wordmark wordmark-${size}`}>LocalGems</Tag>
}

export default Wordmark
