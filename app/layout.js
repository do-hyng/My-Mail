import './globals.css';

export const metadata = {
  icons: { icon: { url: '/mm.svg', type: 'image/svg+xml', sizes: 'any' } },
  title: { default: 'My Mail | 나의 메일함', template: '%s | My Mail' },
  description: '여러 메일 계정을 한곳에서 관리',
};

export default function RootLayout({ children }) {
  return <html lang="ko"><body>{children}</body></html>;
}
