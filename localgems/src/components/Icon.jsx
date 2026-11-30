// Thin gold line icons, drawn on a 48-unit grid in the engraved style of the crest.

const paths = {
  // an arched door left ajar: hidden corners
  door: (
    <>
      <path d="M12 42V20a12 12 0 0 1 24 0v22" />
      <path d="M8 42h32" />
      <path d="M17 42V21a7 7 0 0 1 14 0v21" />
      <path d="M17 21l7 3v18" />
      <circle cx="27" cy="31" r="0.9" fill="currentColor" />
    </>
  ),
  // a covered dish: local tables
  cloche: (
    <>
      <path d="M8 34h32" />
      <path d="M11 34a13 13 0 0 1 26 0" />
      <path d="M24 21v-3" />
      <circle cx="24" cy="16.5" r="1.6" />
      <path d="M16 28a9 9 0 0 1 5-4" />
      <path d="M6 38h36" />
    </>
  ),
  // a ribbon seal with a star: honest ratings
  seal: (
    <>
      <circle cx="24" cy="19" r="11" />
      <circle cx="24" cy="19" r="8" strokeWidth="0.7" />
      <path d="M24 13.6l1.6 3.3 3.6.5-2.6 2.5.6 3.6-3.2-1.7-3.2 1.7.6-3.6-2.6-2.5 3.6-.5z" />
      <path d="M17 28l-4 13 6-3 3 5 2-13" />
      <path d="M31 28l4 13-6-3-3 5-2-13" />
    </>
  ),
  // a cut gem: all gems
  gem: (
    <>
      <path d="M14 12h20l8 10-18 18L6 22z" />
      <path d="M6 22h36" />
      <path d="M19 12l-4 10 9 18 9-18-4-10" />
      <path d="M15 22l9-10 9 10" />
    </>
  ),
  // a tea glass on a saucer: chill
  tea: (
    <>
      <path d="M15 14h18l-3 22H18z" />
      <path d="M16.5 21h15" />
      <path d="M10 40h28" />
      <path d="M13 36.5h22" />
      <path d="M21 10c0-2 2-2 2-4M26 10c0-2 2-2 2-4" />
    </>
  ),
  // two skewers over embers: foodie
  skewer: (
    <>
      <path d="M8 40L38 10" />
      <path d="M16 40L42 14" />
      <rect x="17" y="23" width="6" height="6" rx="1.5" transform="rotate(-45 20 26)" />
      <rect x="23" y="17" width="6" height="6" rx="1.5" transform="rotate(-45 26 20)" />
      <rect x="25" y="25" width="6" height="6" rx="1.5" transform="rotate(-45 28 28)" />
      <path d="M8 44h32" />
    </>
  ),
  // an old key: hidden
  key: (
    <>
      <circle cx="15" cy="24" r="7" />
      <circle cx="15" cy="24" r="2.5" />
      <path d="M22 24h20" />
      <path d="M35 24v6M40 24v4" />
    </>
  ),
  // an olive branch over a low sun: outdoor
  olive: (
    <>
      <path d="M8 38c10-2 20-10 28-26" />
      <ellipse cx="17" cy="32" rx="5" ry="2" transform="rotate(-50 17 32)" />
      <ellipse cx="24" cy="26" rx="5" ry="2" transform="rotate(-60 24 26)" />
      <ellipse cx="30" cy="19" rx="5" ry="2" transform="rotate(-70 30 19)" />
      <ellipse cx="20" cy="37" rx="5" ry="2" transform="rotate(10 20 37)" />
      <ellipse cx="28" cy="31" rx="5" ry="2" transform="rotate(0 28 31)" />
      <circle cx="36" cy="27" r="1.8" fill="currentColor" />
    </>
  ),
  // an amphora: cultural
  amphora: (
    <>
      <path d="M19 8h10" />
      <path d="M20 8v5c-6 3-9 9-9 15 0 7 5 12 13 14 8-2 13-7 13-14 0-6-3-12-9-15V8" />
      <path d="M20 13c-5 0-6 6-3 8M28 13c5 0 6 6 3 8" />
      <path d="M13 27h22" strokeWidth="0.7" />
      <path d="M14 31h20" strokeWidth="0.7" />
    </>
  ),
}

function Icon({ name, size = 44 }) {
  return (
    <svg
      className="icon"
      width={size}
      height={size}
      viewBox="0 0 48 48"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.3"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      {paths[name]}
    </svg>
  )
}

export default Icon
