import { useState } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Controller, useForm } from "react-hook-form";
import { toast } from "sonner";
import { ConfirmDialog } from "@/components/system/ConfirmDialog";
import { ChoiceGroup, Field, fieldClass, SwitchField } from "@/components/system/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { priorityOptions } from "@/lib/schemas/taskForm";
import { taskEditChanges, taskEditSchema, taskEditValues } from "@/lib/taskEdit";
import { isOneOff } from "@/lib/tasks";
import { useUpdateTask } from "@/queries/tasks";
import type { Task, UpdateTaskInput } from "@/types/task";

const scopeOptions = [
    { value: "today", label: "Solo este día" },
    { value: "routine", label: "Toda la habilidad" },
] as const;

interface TaskEditFormProps {
    task: Task;
    onClose: () => void;
}

/** Keeps the values from when it opened: a status change meanwhile must not reset the fields. */
export function TaskEditForm({ task, onClose }: TaskEditFormProps) {
    const [original] = useState(() => taskEditValues(task));
    const [routineChanges, setRoutineChanges] = useState<UpdateTaskInput | null>(null);
    const updateTask = useUpdateTask(task.id);
    const {
        control,
        formState: { errors, isDirty },
        handleSubmit,
        register,
        watch,
    } = useForm({
        defaultValues: original,
        mode: "onTouched",
        resolver: zodResolver(taskEditSchema(original)),
    });
    const isSingleDay = isOneOff(task.frequencyConfig);
    const scope = watch("scope");

    const save = (changes: UpdateTaskInput) => {
        updateTask.mutate(changes, {
            onSuccess: () => {
                toast.success(
                    changes.apply_to_schedule ? "Habilidad actualizada." : "Misión actualizada.",
                );
                onClose();
            },
            onSettled: () => setRoutineChanges(null),
        });
    };

    const submit = handleSubmit((values) => {
        const changes = taskEditChanges(original, values);
        if (Object.keys(changes).length === 0) {
            onClose();
        } else if (values.scope === "routine") {
            setRoutineChanges({ ...changes, apply_to_schedule: true });
        } else {
            save(changes);
        }
    });

    return (
        <form className="space-y-4" noValidate onSubmit={submit}>
            {!isSingleDay && task.canApplyToSchedule ? (
                <Controller
                    control={control}
                    name="scope"
                    render={({ field }) => (
                        <ChoiceGroup
                            hint={
                                scope === "routine"
                                    ? "Cambia esta misión y las próximas de la habilidad."
                                    : "Cambia solo la misión de este día."
                            }
                            label="Aplicar cambios a"
                            onChange={field.onChange}
                            options={scopeOptions}
                            value={field.value}
                        />
                    )}
                />
            ) : null}
            <Field error={errors.title?.message} label="Título">
                {(input) => <Input {...input} {...register("title")} className={fieldClass} />}
            </Field>
            <Field error={errors.description?.message} label="Descripción">
                {(input) => (
                    <Textarea {...input} {...register("description")} className="rounded-sm" />
                )}
            </Field>
            {isSingleDay ? (
                <Field error={errors.date?.message} label="Fecha">
                    {(input) => (
                        <Input {...input} {...register("date")} className={fieldClass} type="date" />
                    )}
                </Field>
            ) : null}
            <div className="grid grid-cols-2 gap-4">
                <Field error={errors.startTime?.message} label="Empieza">
                    {(input) => (
                        <Input {...input} {...register("startTime")} className={fieldClass} type="time" />
                    )}
                </Field>
                <Field error={errors.endTime?.message} label="Termina">
                    {(input) => (
                        <Input {...input} {...register("endTime")} className={fieldClass} type="time" />
                    )}
                </Field>
                <Field error={errors.durationMinutes?.message} label="Duración (min)">
                    {(input) => (
                        <Input
                            {...input}
                            {...register("durationMinutes")}
                            className={fieldClass}
                            inputMode="numeric"
                        />
                    )}
                </Field>
                <Field error={errors.targetCount?.message} label="Objetivo (veces)">
                    {(input) => (
                        <Input
                            {...input}
                            {...register("targetCount")}
                            className={fieldClass}
                            inputMode="numeric"
                        />
                    )}
                </Field>
            </div>
            <Controller
                control={control}
                name="priority"
                render={({ field }) => (
                    <ChoiceGroup
                        label="Prioridad"
                        onChange={field.onChange}
                        options={priorityOptions}
                        value={field.value}
                    />
                )}
            />
            <Controller
                control={control}
                name="isRequired"
                render={({ field }) => (
                    <SwitchField
                        checked={field.value}
                        hint="Aparece primero en la misión diaria."
                        label="Misión obligatoria"
                        onChange={field.onChange}
                    />
                )}
            />
            <Field error={errors.category?.message} label="Categoría">
                {(input) => <Input {...input} {...register("category")} className={fieldClass} />}
            </Field>
            <div className="flex flex-wrap justify-end gap-2">
                <Button onClick={onClose} size="touch" type="button" variant="outline">
                    Cancelar
                </Button>
                <Button disabled={updateTask.isPending || !isDirty} size="touch" type="submit">
                    {updateTask.isPending ? <Loader2 aria-hidden className="animate-spin" /> : null}
                    Guardar cambios
                </Button>
            </div>
            <ConfirmDialog
                confirmLabel="Aplicar a la habilidad"
                description={`Las próximas misiones de «${task.title}» usarán estos cambios.`}
                onConfirm={() => (routineChanges ? save(routineChanges) : undefined)}
                onOpenChange={(open) => (open ? undefined : setRoutineChanges(null))}
                open={routineChanges !== null}
                pending={updateTask.isPending}
                title="Cambiar habilidad"
            />
        </form>
    );
}
