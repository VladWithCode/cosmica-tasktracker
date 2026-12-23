import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { DeleteAccountForm } from "./AccountForms";

const navigate = vi.hoisted(() => vi.fn());
vi.mock("@tanstack/react-router", () => ({ useRouter: () => ({ navigate }) }));

afterEach(() => {
    cleanup();
    vi.unstubAllGlobals();
    vi.clearAllMocks();
});

function submitPassword(status: number, error: string | null, message: string) {
    const requests: Array<{ url: string; init?: RequestInit }> = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
        requests.push({ url, init });
        return Response.json({ data: null, error, message }, { status });
    });
    render(
        <QueryClientProvider client={new QueryClient()}>
            <DeleteAccountForm />
        </QueryClientProvider>,
    );
    const submit = screen.getByRole("button", { name: "Eliminar mi cuenta" });
    expect(submit.hasAttribute("disabled")).toBe(true);
    expect(requests).toHaveLength(0);

    fireEvent.change(screen.getByLabelText("Tu contraseña"), { target: { value: "Test1234" } });
    fireEvent.click(submit);
    return requests;
}

describe("<DeleteAccountForm />", () => {
    it("deletes the account with the password and leaves the session", async () => {
        const requests = submitPassword(200, null, "Cuenta eliminada");

        await waitFor(() => expect(navigate).toHaveBeenCalledWith({ to: "/login" }));
        expect(requests[0]!.url).toBe("/api/v1/profile");
        expect(requests[0]!.init?.method).toBe("DELETE");
        expect(requests[0]!.init?.body).toBe(JSON.stringify({ password: "Test1234" }));
    });

    it("stays when the password is wrong", async () => {
        submitPassword(400, "wrong_password", "La contraseña es incorrecta");

        expect(await screen.findByText("La contraseña es incorrecta")).toBeTruthy();
        expect(navigate).not.toHaveBeenCalled();
    });
});
