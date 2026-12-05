import Link from 'next/link';

export default function Brand() {
  return (
    <Link href="/" className="mm-brand" aria-label="My Mail 홈">
      <img src="/mm.svg" alt="" width="60" height="27" />
      <span>My Mail</span>
    </Link>
  );
}
