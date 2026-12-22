import { zodResolver } from "@hookform/resolvers/zod";
import { Link } from "@tanstack/react-router";
import { useForm } from "react-hook-form";
import { AccessScreen } from "@/components/layout/AccessScreen";
import { Field, fieldClass } from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { PasswordInput } from "@/components/system/PasswordInput";
import { SubmitButton } from "@/components/system/SubmitButton";
import { Input } from "@/components/ui/input";
import { setServerErrors } from "@/lib/formErrors";
import { loginSchema, type LoginValues } from "@/lib/schemas/account";
import { useLogin } from "@/queries/auth";

export function LoginPage() {
    const login = useLogin();
    const form = useForm<LoginValues>({
        defaultValues: { username: "", password: "" },
        resolver: zodResolver(loginSchema),
    });
    const { errors } = form.formState;

    const submit = form.handleSubmit((values) =>
        login.mutate(
            { username: values.username.toLowerCase(), password: values.password },
            { onError: (error) => setServerErrors(form, error) },
        ),
    );

    return (
        <AccessScreen
            footer={
                <>
                    ¿No tienes cuenta?{" "}
                    <Link
                        className="inline-flex min-h-11 items-center font-semibold text-primary-text underline underline-offset-4"
                        to="/register"
                    >
                        Despertar como jugador
                    </Link>
                </>
            }
            subtitle="Entra con tu usuario y contraseña"
            title="Acceso al sistema"
        >
            <form className="space-y-4" noValidate onSubmit={(event) => void submit(event)}>
                <FormError message={errors.root?.message} />
                <Field error={errors.username?.message} label="Usuario">
                    {(control) => (
                        <Input
                            {...control}
                            {...form.register("username")}
                            autoCapitalize="none"
                            autoComplete="username"
                            className={fieldClass}
                        />
                    )}
                </Field>
                <Field error={errors.password?.message} label="Contraseña">
                    {(control) => (
                        <PasswordInput
                            {...control}
                            {...form.register("password")}
                            autoComplete="current-password"
                        />
                    )}
                </Field>
                <SubmitButton className="w-full" pending={login.isPending}>
                    Entrar
                </SubmitButton>
            </form>
        </AccessScreen>
    );
}
