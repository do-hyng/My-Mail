import AuthPage from '../../components/AuthPage';

export const metadata = {
  title: '회원가입',
};

export default function SignupPage() {
  return <AuthPage mode="signup" />;
}
