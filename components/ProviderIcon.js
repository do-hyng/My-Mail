// Service icons for the mail providers My Mail supports. Each is a small tile in the
// service's own color with a simple glyph, drawn here rather than copied from brand artwork.
// The icons are decorative: every place that shows one also shows the service name as text.

const glyphs = {
  gmail: (
    <path d="M5 17.5V7.6l7 5.3 7-5.3v9.9" fill="none" stroke="#d93025" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
  ),
  naver: <path d="M7.2 17V7h2.7l4.3 6.1V7h2.6v10h-2.7l-4.3-6.1V17z" fill="#fff" />,
  kakao: (
    <>
      <rect x="5" y="7" width="14" height="10.2" rx="1.6" fill="#3a1d1d" />
      <path d="M5.9 8.1l6.1 4.5 6.1-4.5" fill="none" stroke="#fee500" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
    </>
  ),
  daum: (
    <path fillRule="evenodd" d="M7.3 7h4.5c3.2 0 5.3 2 5.3 5s-2.1 5-5.3 5H7.3zm2.6 2.3v5.4h1.8c1.6 0 2.7-1.1 2.7-2.7s-1.1-2.7-2.7-2.7z" fill="#fff" />
  ),
};

export default function ProviderIcon({ provider, className = "" }) {
  const glyph = glyphs[provider];
  if (!glyph) return null;
  return (
    <span className={("account-mark provider-icon provider-" + provider + " " + className).trim()} aria-hidden="true">
      <svg viewBox="0 0 24 24" focusable="false">{glyph}</svg>
    </span>
  );
}
