import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { NoteForm } from "./NoteForm";

afterEach(cleanup);

function renderForm(initial?: { title: string; content: string }) {
    const onSubmit = vi.fn();
    render(
        <NoteForm
            error={undefined}
            initial={initial}
            onCancel={() => undefined}
            onSubmit={onSubmit}
            pending={false}
            submitLabel="Guardar"
        />,
    );
    return onSubmit;
}

describe("NoteForm", () => {
    it("saves a note without a title and starts on the content", () => {
        const onSubmit = renderForm();
        const content = screen.getByLabelText("¿Qué quieres anotar?");
        expect(document.activeElement).toBe(content);
        fireEvent.change(content, { target: { value: " Leche " } });
        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
        expect(onSubmit).toHaveBeenCalledWith({ title: "", content: "Leche" });
    });

    it("edits the title", () => {
        const onSubmit = renderForm({ title: "Compras", content: "Leche" });
        fireEvent.change(screen.getByLabelText("Título (opcional)"), { target: { value: " Súper " } });
        fireEvent.click(screen.getByRole("button", { name: "Guardar" }));
        expect(onSubmit).toHaveBeenCalledWith({ title: "Súper", content: "Leche" });
    });
});
