import { SignInScreen, type SignInScreenProps } from '@chrisbridewell/auth';
import { Link } from 'react-router';

export function SignIn({ initialStep }: Pick<SignInScreenProps, 'initialStep'>) {
  return (
    <SignInScreen
      appName="Collectible Catalog"
      initialStep={initialStep ?? 'signIn'}
      footer={<Link to="/">Browse public collections</Link>}
    />
  );
}
