import { useId } from "react";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Controller, useForm, type Control, type UseFormReturn } from "react-hook-form";
import {
    ChoiceGroup,
    Field,
    fieldClass,
    FieldNote,
    FormSection,
    SwitchField,
} from "@/components/system/Field";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import {
    customUnitLabels,
    priorityOptions,
    repeatsOnWeekdays,
    taskFormSchema,
    type RepeatPattern,
    type TaskFormValues,
} from "@/lib/schemas/taskForm";
import { cn } from "@/lib/utils";

const kindOptions = [
    { value: "once", label: "Misión única", hint: "Para un solo día" },
    { value: "routine", label: "Habilidad", hint: "Rutina que se repite" },
] as const;

const timeOptions = [
    { value: "anytime", label: "Cualquier hora" },
    { value: "time", label: "A una hora" },
    { value: "duration", label: "Duración" },
] as const;

const goalOptions = [
    { value: "none", label: "Ninguno" },
    { value: "count", label: "Veces" },
    { value: "water", label: "Agua" },
] as const;

const waterUnitOptions = [
    { value: "vasos", label: "Vasos" },
    { value: "litros", label: "Litros" },
] as const;

const waterTargets = { vasos: "8", litros: "2" };

const repeatOptions: Array<{ value: RepeatPattern; label: string; hint: string }> = [
    { value: "daily", label: "Diario", hint: "Todos los días" },
    { value: "weekly", label: "Semanal", hint: "Elige días" },
    { value: "biweekly", label: "Quincenal", hint: "Cada 2 semanas" },
    { value: "monthly", label: "Mensual", hint: "Mismo día del mes" },
    { value: "bimonthly", label: "Bimestral", hint: "Cada 2 meses" },
    { value: "yearly", label: "Anual", hint: "Misma fecha" },
    { value: "custom", label: "Personalizado", hint: "Intervalo libre" },
];

const weekdays = [
    { value: 1, short: "L", label: "Lunes" },
    { value: 2, short: "M", label: "Martes" },
    { value: 3, short: "X", label: "Miércoles" },
    { value: 4, short: "J", label: "Jueves" },
    { value: 5, short: "V", label: "Viernes" },
    { value: 6, short: "S", label: "Sábado" },
    { value: 0, short: "D", label: "Domingo" },
];

interface TaskFormProps {
    defaultValues: TaskFormValues;
    /** People the user can create for, besides themselves. */
    owners?: Array<{ id: string; name: string }>;
    /** Set when editing a routine: the kind and the owner cannot change. */
    isRoutineEdit?: boolean;
    submitLabel: string;
    pending: boolean;
    error: string | undefined;
    onCancel: () => void;
    onSubmit: (values: TaskFormValues) => void;
}

export function TaskForm({
    defaultValues,
    owners = [],
    isRoutineEdit = false,
    submitLabel,
    pending,
    error,
    onCancel,
    onSubmit,
}: TaskFormProps) {
    const form = useForm<TaskFormValues>({
        defaultValues,
        mode: "onTouched",
        resolver: zodResolver(taskFormSchema),
    });
    const {
        control,
        formState: { errors },
        handleSubmit,
        register,
        setValue,
        watch,
    } = form;
    const kind = watch("kind");
    const timeMode = watch("timeMode");
    const isRoutine = kind === "routine";

    const changeKind = (next: TaskFormValues["kind"]) => {
        setValue("kind", next);
        // Water reminders belong to routines.
        if (next === "once" && watch("goal") === "water") {
            setValue("goal", "count");
        }
    };

    return (
        <form className="space-y-5" noValidate onSubmit={handleSubmit(onSubmit)}>
            {isRoutineEdit ? null : (
                <ChoiceGroup label="Tipo" onChange={changeKind} options={kindOptions} value={kind} />
            )}
            {owners.length > 0 ? (
                <Controller
                    control={control}
                    name="ownerId"
                    render={({ field }) => (
                        <ChoiceGroup
                            label="Para"
                            onChange={(value) => field.onChange(value === "me" ? "" : value)}
                            options={[
                                { value: "me", label: "Yo" },
                                ...owners.map((owner) => ({ value: owner.id, label: owner.name })),
                            ]}
                            value={field.value || "me"}
                        />
                    )}
                />
            ) : null}
            <Field error={errors.title?.message} label="Título">
                {(input) => (
                    <Input
                        {...input}
                        {...register("title")}
                        autoComplete="off"
                        className={fieldClass}
                    />
                )}
            </Field>
            <Field error={errors.description?.message} label="Descripción (opcional)">
                {(input) => <Textarea {...input} {...register("description")} className="rounded-sm" />}
            </Field>

            <FormSection title="Cuándo">
                <div className={cn("grid gap-4", isRoutine && "sm:grid-cols-2")}>
                    <Field error={errors.date?.message} label={isRoutine ? "Desde" : "Fecha"}>
                        {(input) => (
                            <Input {...input} {...register("date")} className={fieldClass} type="date" />
                        )}
                    </Field>
                    {isRoutine ? (
                        <Field error={errors.endDate?.message} label="Hasta (opcional)">
                            {(input) => (
                                <Input
                                    {...input}
                                    {...register("endDate")}
                                    className={fieldClass}
                                    type="date"
                                />
                            )}
                        </Field>
                    ) : null}
                </div>
                {isRoutine ? <RepeatFields form={form} /> : null}
            </FormSection>

            <FormSection title="Horario">
                <Controller
                    control={control}
                    name="timeMode"
                    render={({ field }) => (
                        <ChoiceGroup
                            className="sm:grid-cols-3"
                            label="Momento del día"
                            onChange={field.onChange}
                            options={timeOptions}
                            value={field.value}
                        />
                    )}
                />
                {timeMode === "time" ? (
                    <div className="grid grid-cols-2 gap-4">
                        <Field error={errors.startTime?.message} label="Empieza">
                            {(input) => (
                                <Input
                                    {...input}
                                    {...register("startTime")}
                                    className={fieldClass}
                                    type="time"
                                />
                            )}
                        </Field>
                        <Field error={errors.endTime?.message} label="Termina (opcional)">
                            {(input) => (
                                <Input
                                    {...input}
                                    {...register("endTime")}
                                    className={fieldClass}
                                    type="time"
                                />
                            )}
                        </Field>
                    </div>
                ) : null}
                {timeMode === "duration" ? (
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
                ) : null}
            </FormSection>

            <FormSection title="Objetivo">
                <GoalFields form={form} />
            </FormSection>

            <FormSection title="Importancia">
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
                <FormSwitch
                    control={control}
                    hint="Aparece primero en la misión diaria."
                    label="Misión obligatoria"
                    name="isRequired"
                />
                <Field error={errors.category?.message} label="Categoría (opcional)">
                    {(input) => <Input {...input} {...register("category")} className={fieldClass} />}
                </Field>
            </FormSection>

            {error ? (
                <p
                    className="rounded-sm border border-destructive/60 px-3 py-2 text-sm font-semibold text-destructive"
                    role="alert"
                >
                    {error}
                </p>
            ) : null}
            <div className="flex flex-wrap justify-end gap-2">
                <Button onClick={onCancel} size="touch" type="button" variant="outline">
                    Cancelar
                </Button>
                <Button disabled={pending} size="touch" type="submit">
                    {pending ? <Loader2 aria-hidden className="animate-spin" /> : null}
                    {submitLabel}
                </Button>
            </div>
        </form>
    );
}

function RepeatFields({ form }: { form: UseFormReturn<TaskFormValues> }) {
    const {
        control,
        formState: { errors },
        register,
        watch,
    } = form;
    const repeat = watch("repeat");
    const customUnit = watch("customUnit");

    return (
        <>
            <Controller
                control={control}
                name="repeat"
                render={({ field }) => (
                    <ChoiceGroup
                        className="grid-cols-2 sm:grid-cols-3"
                        label="Se repite"
                        onChange={field.onChange}
                        options={repeatOptions}
                        value={field.value}
                    />
                )}
            />
            {repeat === "custom" ? (
                <div className="grid grid-cols-2 gap-4">
                    <Field error={errors.customInterval?.message} label="Cada">
                        {(input) => (
                            <Input
                                {...input}
                                {...register("customInterval")}
                                className={fieldClass}
                                inputMode="numeric"
                            />
                        )}
                    </Field>
                    <Field label="Unidad">
                        {(input) => (
                            <select
                                {...input}
                                {...register("customUnit")}
                                className="h-11 w-full rounded-sm border border-input bg-card px-3 text-base outline-none focus-visible:border-ring focus-visible:ring-[3px] focus-visible:ring-ring/50 md:text-sm"
                            >
                                {Object.entries(customUnitLabels).map(([value, label]) => (
                                    <option key={value} value={value}>
                                        {label}
                                    </option>
                                ))}
                            </select>
                        )}
                    </Field>
                </div>
            ) : null}
            {repeatsOnWeekdays({ repeat, customUnit }) ? (
                <Controller
                    control={control}
                    name="weekdays"
                    render={({ field }) => (
                        <WeekdayPicker
                            error={errors.weekdays?.message}
                            onChange={field.onChange}
                            value={field.value}
                        />
                    )}
                />
            ) : null}
        </>
    );
}

function WeekdayPicker({
    value,
    error,
    onChange,
}: {
    value: number[];
    error: string | undefined;
    onChange: (value: number[]) => void;
}) {
    const id = useId();

    return (
        <div className="space-y-1.5">
            <p className="text-sm font-semibold text-foreground" id={id}>
                Días de la semana
            </p>
            <div
                aria-describedby={error ? `${id}-note` : undefined}
                aria-labelledby={id}
                className="grid grid-cols-7 gap-1 sm:gap-2"
                role="group"
            >
                {weekdays.map((day) => {
                    const isSelected = value.includes(day.value);
                    return (
                        <button
                            aria-label={day.label}
                            aria-pressed={isSelected}
                            className={cn(
                                "flex h-11 items-center justify-center rounded-sm border text-sm font-bold transition-colors duration-150",
                                isSelected
                                    ? "border-primary bg-primary text-primary-foreground"
                                    : "border-primary/25 text-muted-foreground hover:bg-secondary",
                            )}
                            key={day.value}
                            onClick={() =>
                                onChange(
                                    isSelected
                                        ? value.filter((item) => item !== day.value)
                                        : [...value, day.value],
                                )
                            }
                            type="button"
                        >
                            {day.short}
                        </button>
                    );
                })}
            </div>
            <FieldNote error={error} id={`${id}-note`} />
        </div>
    );
}

function GoalFields({ form }: { form: UseFormReturn<TaskFormValues> }) {
    const {
        control,
        formState: { errors },
        getValues,
        register,
        setValue,
        watch,
    } = form;
    const kind = watch("kind");
    const goal = watch("goal");

    const changeGoal = (next: TaskFormValues["goal"]) => {
        setValue("goal", next);
        if (next === "water") {
            setValue("title", getValues("title") || "Tomar agua");
            setValue("category", getValues("category") || "Hidratación");
            setValue("targetCount", waterTargets[getValues("waterUnit")]);
        }
    };

    const changeWaterUnit = (unit: TaskFormValues["waterUnit"]) => {
        setValue("waterUnit", unit);
        setValue("targetCount", waterTargets[unit]);
    };

    return (
        <>
            <ChoiceGroup
                className="grid-cols-3"
                label="Qué cuenta"
                onChange={changeGoal}
                options={
                    kind === "once" ? goalOptions.filter(({ value }) => value !== "water") : goalOptions
                }
                value={goal}
            />
            {goal === "water" ? (
                <ChoiceGroup
                    label="Unidad"
                    onChange={changeWaterUnit}
                    options={waterUnitOptions}
                    value={watch("waterUnit")}
                />
            ) : null}
            {goal === "none" ? null : (
                <Field
                    error={errors.targetCount?.message}
                    label={goal === "water" ? `${unitLabel(watch("waterUnit"))} al día` : "Veces al día"}
                >
                    {(input) => (
                        <Input
                            {...input}
                            {...register("targetCount")}
                            className={fieldClass}
                            inputMode="numeric"
                        />
                    )}
                </Field>
            )}
            {goal === "water" ? (
                <FormSwitch
                    control={control}
                    hint="Mensajes del Sistema a lo largo del día."
                    label="Recordarme tomar agua"
                    name="waterReminder"
                />
            ) : null}
        </>
    );
}

function unitLabel(unit: TaskFormValues["waterUnit"]) {
    return unit === "litros" ? "Litros" : "Vasos";
}

function FormSwitch({
    control,
    name,
    label,
    hint,
}: {
    control: Control<TaskFormValues>;
    name: "isRequired" | "waterReminder";
    label: string;
    hint: string;
}) {
    return (
        <Controller
            control={control}
            name={name}
            render={({ field }) => (
                <SwitchField checked={field.value} hint={hint} label={label} onChange={field.onChange} />
            )}
        />
    );
}
