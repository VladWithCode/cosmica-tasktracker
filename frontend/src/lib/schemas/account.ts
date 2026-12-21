import { z } from "zod";

const fullname = z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(80, "El nombre no puede pasar de 80 caracteres");

const email = z
    .string()
    .trim()
    .refine((value) => value === "" || /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value), {
        message: "Ingresa un correo válido",
    });

const newPassword = z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(128, "La contraseña no puede pasar de 128 caracteres")
    .regex(/[A-Za-z]/, "Incluye al menos una letra")
    .regex(/[0-9]/, "Incluye al menos un número");

const samePassword = {
    message: "Las contraseñas no coinciden",
    path: ["confirmPassword"],
};

export const loginSchema = z.object({
    username: z.string().trim().min(3, "El usuario debe tener al menos 3 caracteres"),
    password: z.string().min(1, "La contraseña es requerida"),
});

export const registerSchema = z
    .object({
        fullname,
        username: z
            .string()
            .trim()
            .regex(/^[a-zA-Z0-9_-]{3,32}$/, "Usa 3-32 caracteres: a-z, 0-9, _ o -"),
        email,
        password: newPassword,
        confirmPassword: z.string().min(1, "Confirma tu contraseña"),
    })
    .refine((data) => data.password === data.confirmPassword, samePassword);

export const profileSchema = z.object({ fullname, email });

export const passwordSchema = z
    .object({
        currentPassword: z.string().min(1, "Escribe tu contraseña actual"),
        password: newPassword,
        confirmPassword: z.string().min(1, "Confirma tu contraseña"),
    })
    .refine((data) => data.password === data.confirmPassword, samePassword);

export type LoginValues = z.infer<typeof loginSchema>;
export type RegisterValues = z.infer<typeof registerSchema>;
export type ProfileValues = z.infer<typeof profileSchema>;
export type PasswordValues = z.infer<typeof passwordSchema>;
