import Link from 'next/link';

export default function Brand() {
  return (
    <Link href="/" className="mm-brand" aria-label="My Mail 홈">
      <img src="/mark.svg" alt="" width="30" height="30" />
      <span>My Mail</span>
    </Link>
  );
}
