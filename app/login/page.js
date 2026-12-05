import AuthPage from '../../components/AuthPage';

export const metadata = {
  title: '로그인',
};

export default function LoginPage() {
  return <AuthPage mode="login" />;
}
