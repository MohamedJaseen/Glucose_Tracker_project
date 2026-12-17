import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router";
import { Alert } from "../../components/ui/Alert.jsx";
import { Button } from "../../components/ui/Button.jsx";
import { Input } from "../../components/ui/Input.jsx";
import { AuthLayout } from "./AuthLayout.jsx";
import { useRegister } from "./authHooks.js";

export function RegisterPage() {
  const [values, setValues] = useState({ name: "", email: "", password: "" });
  const registration = useRegister();
  const navigate = useNavigate();

  useEffect(() => {
    if (registration.isSuccess) {
      navigate("/login", {
        replace: true,
        state: { notice: "Your account is ready. Sign in to continue." },
      });
    }
  }, [navigate, registration.isSuccess]);

  function handleSubmit(event) {
    event.preventDefault();
    registration.reset();
    registration.mutate(values);
  }

  function updateField(event) {
    registration.reset();
    setValues((current) => ({
      ...current,
      [event.target.name]: event.target.value,
    }));
  }

  const error = registration.error;

  return (
    <AuthLayout
      eyebrow="A gentler way to stay on track"
      title="Create your account"
      footer={
        <>
          Already have an account? <Link to="/login">Sign in</Link>
        </>
      }
    >
      <form className="form-stack" onSubmit={handleSubmit}>
        {error && !error.field && <Alert>{error.message}</Alert>}
        <Input
          id="name"
          name="name"
          label="Your name"
          autoComplete="name"
          required
          maxLength={100}
          value={values.name}
          error={error?.field === "name" ? error.message : undefined}
          onChange={updateField}
        />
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
          autoComplete="new-password"
          required
          minLength={8}
          maxLength={72}
          value={values.password}
          error={error?.field === "password" ? error.message : undefined}
          onChange={updateField}
        />
        <p className="field-hint">Use at least 8 characters.</p>
        <Button type="submit" disabled={registration.isPending}>
          {registration.isPending ? "Creating account…" : "Create account"}
        </Button>
      </form>
    </AuthLayout>
  );
}
