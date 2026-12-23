import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { useForm } from "react-hook-form";
import { Field, fieldClass } from "@/components/system/Field";
import { FormError } from "@/components/system/FormError";
import { PasswordInput } from "@/components/system/PasswordInput";
import { SubmitButton } from "@/components/system/SubmitButton";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { ApiError } from "@/lib/api";
import { setServerErrors } from "@/lib/formErrors";
import {
    passwordSchema,
    profileSchema,
    type PasswordValues,
    type ProfileValues,
} from "@/lib/schemas/account";
import { useChangePassword, useDeleteAccount } from "@/queries/auth";
import { useUpdateProfile } from "@/queries/profile";
import type { UserProfile } from "@/types/profile";

export function ProfileForm({ profile }: { profile: UserProfile }) {
    const update = useUpdateProfile();
    const form = useForm<ProfileValues>({
        resolver: zodResolver(profileSchema),
        values: { fullname: profile.fullname, email: profile.email ?? "" },
    });
    const { errors, isDirty } = form.formState;

    const submit = form.handleSubmit((values) =>
        update.mutate(values, {
            onError: (error) => setServerErrors(form, error, { email_taken: "email" }),
        }),
    );

    return (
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
            <SubmitButton className="w-full" disabled={!isDirty} pending={update.isPending}>
                Guardar datos
            </SubmitButton>
        </form>
    );
}

export function PasswordForm({ onDone }: { onDone: () => void }) {
    const changePassword = useChangePassword();
    const form = useForm<PasswordValues>({
        defaultValues: { currentPassword: "", password: "", confirmPassword: "" },
        resolver: zodResolver(passwordSchema),
    });
    const { errors } = form.formState;

    const showError = (error: Error) => {
        // The server answers 400 without a field when the current password is wrong.
        if (error instanceof ApiError && error.status === 400) {
            form.setError("currentPassword", { message: error.message }, { shouldFocus: true });
            return;
        }
        setServerErrors(form, error);
    };

    const submit = form.handleSubmit((values) =>
        changePassword.mutate(
            { current_password: values.currentPassword, new_password: values.password },
            { onSuccess: onDone, onError: showError },
        ),
    );

    return (
        <form className="space-y-4" noValidate onSubmit={(event) => void submit(event)}>
            <FormError message={errors.root?.message} />
            <Field error={errors.currentPassword?.message} label="Contraseña actual">
                {(control) => (
                    <PasswordInput
                        {...control}
                        {...form.register("currentPassword")}
                        autoComplete="current-password"
                    />
                )}
            </Field>
            <Field
                error={errors.password?.message}
                hint="Al menos 8 caracteres, con una letra y un número"
                label="Contraseña nueva"
            >
                {(control) => (
                    <PasswordInput
                        {...control}
                        {...form.register("password")}
                        autoComplete="new-password"
                    />
                )}
            </Field>
            <Field error={errors.confirmPassword?.message} label="Repite la contraseña nueva">
                {(control) => (
                    <PasswordInput
                        {...control}
                        {...form.register("confirmPassword")}
                        autoComplete="new-password"
                    />
                )}
            </Field>
            <SubmitButton className="w-full" pending={changePassword.isPending}>
                Cambiar contraseña
            </SubmitButton>
        </form>
    );
}

export function DeleteAccountForm() {
    const [password, setPassword] = useState("");
    const deleteAccount = useDeleteAccount();
    const { error, isPending } = deleteAccount;
    const isWrongPassword = error instanceof ApiError && error.code === "wrong_password";

    return (
        <form
            className="space-y-4"
            onSubmit={(event) => {
                event.preventDefault();
                deleteAccount.mutate(password);
            }}
        >
            <p className="text-sm text-foreground">
                Se borran tus misiones, habilidades, bitácora, historial y accesos compartidos. Si
                quieres conservar una copia, descarga un respaldo antes. Los que guardaste en Google
                Drive siguen ahí.
            </p>
            <FormError message={isWrongPassword ? undefined : error?.message} />
            <Field error={isWrongPassword ? error.message : undefined} label="Tu contraseña">
                {(control) => (
                    <PasswordInput
                        {...control}
                        autoComplete="current-password"
                        onChange={(event) => setPassword(event.target.value)}
                        value={password}
                    />
                )}
            </Field>
            <Button
                className="w-full"
                disabled={!password || isPending}
                size="touch"
                type="submit"
                variant="destructive"
            >
                {isPending ? <Loader2 aria-hidden className="animate-spin" /> : null}
                Eliminar mi cuenta
            </Button>
        </form>
    );
}
