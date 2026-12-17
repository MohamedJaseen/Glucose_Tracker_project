import { useEffect, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { Spinner } from "../../components/ui/Spinner.jsx";
import { AuthLayout } from "./AuthLayout.jsx";
import { useLogin } from "./authHooks.js";

export function LoginPage() {
  const [values, setValues] = useState({ email: "", password: "" });
  const login = useLogin();
  const navigate = useNavigate();
  const location = useLocation();
  const notice = location.state?.notice;

  useEffect(() => {
    if (login.isSuccess) {
      navigate(location.state?.from?.pathname ?? "/dashboard", {
        replace: true,
      });
    }
  }, [login.isSuccess, location.state?.from?.pathname, navigate]);

  function handleSubmit(event) {
    event.preventDefault();
    login.reset();
    login.mutate(values);
  }

  function updateField(event) {
    login.reset();
    setValues((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  const error = login.error;

  return (
    <AuthLayout
      eyebrow="Welcome back"
      title="Sign in to your account"
      footer={
        <>
          New to Sweety? <Link to="/register">Create an account</Link>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {notice && <Alert variant="success">{notice}</Alert>}
        {error && !error.field && <Alert>{error.message}</Alert>}
        <Input
          id="email"
          name="email"
          label="Email address"
          type="email"
          autoComplete="email"
          required
          value={values.email}
          error={error?.field === "email" ? error.message : undefined}
          onChange={updateField}
        />
        <Input
          id="password"
          name="password"
          label="Password"
          type="password"
          autoComplete="current-password"
          required
          value={values.password}
          error={error?.field === "password" ? error.message : undefined}
          onChange={updateField}
        />
        <Button type="submit" disabled={login.isPending}>
          {login.isPending ? "Signing in…" : "Sign in"}
        </Button>
        {login.isPending && <Spinner label="Signing in" />}
      </form>
    </AuthLayout>
  );
}
