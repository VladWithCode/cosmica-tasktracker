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
import { registerSchema, type RegisterValues } from "@/lib/schemas/account";
import { useRegister } from "@/queries/auth";

const legalLinkClass = "font-semibold text-primary-text underline underline-offset-4";

export function RegisterPage() {
    const createAccount = useRegister();
    const form = useForm<RegisterValues>({
        defaultValues: { fullname: "", username: "", email: "", password: "", confirmPassword: "" },
        resolver: zodResolver(registerSchema),
    });
    const { errors } = form.formState;

    const submit = form.handleSubmit((values) =>
        createAccount.mutate(
            {
                fullname: values.fullname,
                username: values.username.toLowerCase(),
                email: values.email || undefined,
                password: values.password,
            },
            {
                onError: (error) =>
                    setServerErrors(form, error, {
                        username_taken: "username",
                        email_taken: "email",
                    }),
            },
        ),
    );

    return (
        <AccessScreen
            footer={
                <>
                    ¿Ya tienes cuenta?{" "}
                    <Link
                        className="inline-flex min-h-11 items-center font-semibold text-primary-text underline underline-offset-4"
                        to="/login"
                    >
                        Entrar al Sistema
                    </Link>
                </>
            }
            subtitle="Registro de nuevo jugador"
            title="Despertar"
        >
            <form className="space-y-4" noValidate onSubmit={(event) => void submit(event)}>
                <FormError message={errors.root?.message} />
                <Field error={errors.fullname?.message} label="Nombre completo">
                    {(control) => (
                        <Input
                            {...control}
                            {...form.register("fullname")}
                            autoComplete="name"
                            className={fieldClass}
                        />
                    )}
                </Field>
                <Field
                    error={errors.username?.message}
                    hint="De 3 a 32 caracteres: a-z, 0-9, _ o -"
                    label="Usuario"
                >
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
                <Field error={errors.email?.message} label="Correo (opcional)">
                    {(control) => (
                        <Input
                            {...control}
                            {...form.register("email")}
                            autoComplete="email"
                            className={fieldClass}
                            type="email"
                        />
                    )}
                </Field>
                <Field
                    error={errors.password?.message}
                    hint="Al menos 8 caracteres, con una letra y un número"
                    label="Contraseña"
                >
                    {(control) => (
                        <PasswordInput
                            {...control}
                            {...form.register("password")}
                            autoComplete="new-password"
                        />
                    )}
                </Field>
                <Field error={errors.confirmPassword?.message} label="Repite la contraseña">
                    {(control) => (
                        <PasswordInput
                            {...control}
                            {...form.register("confirmPassword")}
                            autoComplete="new-password"
                        />
                    )}
                </Field>
                <p className="text-sm text-muted-foreground">
                    Al crear tu cuenta aceptas los{" "}
                    <a className={legalLinkClass} href="/terms.html" target="_blank">
                        términos del servicio
                    </a>{" "}
                    y el{" "}
                    <a className={legalLinkClass} href="/privacy.html" target="_blank">
                        aviso de privacidad
                    </a>
                    .
                </p>
                <SubmitButton className="w-full" pending={createAccount.isPending}>
                    Despertar
                </SubmitButton>
            </form>
        </AccessScreen>
    );
}
