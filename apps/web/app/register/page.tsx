import { AuthForm } from '../../components/auth-form';
import { Card, CardContent, CardHeader, CardTitle } from '../../components/ui/card';

export default function RegisterPage() {
  return (
    <section className="mx-auto max-w-xl">
      <Card>
        <CardHeader>
          <CardTitle className="text-2xl">Create account</CardTitle>
        </CardHeader>
        <CardContent>
          <AuthForm mode="register" />
        </CardContent>
      </Card>
    </section>
  );
}
