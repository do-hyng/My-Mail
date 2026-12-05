import Link from 'next/link';

export default function Brand() {
  return (
    <Link href="/" className="mm-brand" aria-label="My Mail 홈">
      <img src="/mm.png" alt="" width="94" height="37" />
      <span>My Mail</span>
    </Link>
  );
}
