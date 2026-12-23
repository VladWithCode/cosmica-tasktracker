import { queryOptions, useMutation, useQueryClient } from "@tanstack/react-query";
import { toast } from "sonner";
import { ApiError, apiRequest } from "@/lib/api";
import { removeWithUndo } from "@/lib/removeWithUndo";
import { queryClient } from "@/queries/queryClient";
import type {
    MarketCatalog,
    ProductInput,
    ProductPrices,
    StoreInput,
    Ticket,
    TicketInput,
} from "@/types/market";

const marketQueryKey = ["market"] as const;

export const getMarketCatalogOpts = queryOptions({
    queryKey: [...marketQueryKey, "catalog"] as const,
    queryFn: async (): Promise<MarketCatalog> => {
        const data = await apiRequest<MarketCatalog>("/api/v1/market/catalog", {
            fallback: "No se pudieron cargar tus productos.",
        });
        return { stores: data.stores ?? [], products: data.products ?? [] };
    },
    staleTime: 60_000,
});

export function getTicketsOpts(range: { from: string; to: string }) {
    return queryOptions({
        queryKey: [...marketQueryKey, "tickets", range.from, range.to] as const,
        queryFn: async () => {
            const data = await apiRequest<{ tickets: Ticket[] }>("/api/v1/market/tickets", {
                query: range,
                fallback: "No se pudieron cargar tus compras.",
            });
            return data.tickets ?? [];
        },
        staleTime: 60_000,
    });
}

export function getTicketOpts(id: string) {
    return queryOptions({
        queryKey: [...marketQueryKey, "ticket", id] as const,
        queryFn: () => requestTicket(id, { fallback: "No se pudo cargar la compra." }),
        staleTime: 60_000,
    });
}

async function requestTicket(id: string, options: Parameters<typeof apiRequest>[1]) {
    const data = await apiRequest<{ ticket: Ticket }>(`/api/v1/market/tickets/${id}`, options);
    if (!data.ticket) {
        throw new Error("La respuesta no incluyó la compra.");
    }
    return data.ticket;
}

export function getProductPricesOpts(id: string) {
    return queryOptions({
        queryKey: [...marketQueryKey, "prices", id] as const,
        queryFn: async (): Promise<ProductPrices> => {
            const { product, history, current } = await apiRequest<ProductPrices>(
                `/api/v1/market/products/${id}/prices`,
                { fallback: "No se pudieron cargar los precios." },
            );
            if (!product) {
                throw new Error("La respuesta no incluyó el producto.");
            }
            return { product, history: history ?? [], current: current ?? [] };
        },
        staleTime: 60_000,
    });
}

/** Tickets carry the names of stores and products, so everything changes together. */
function useInvalidateMarket() {
    const client = useQueryClient();
    return () => void client.invalidateQueries({ queryKey: marketQueryKey });
}

export function useSaveTicket(id: string) {
    const invalidate = useInvalidateMarket();
    return useMutation({
        mutationFn: async (input: TicketInput) => {
            try {
                return await requestTicket(id, {
                    method: "PUT",
                    body: input,
                    fallback: "No se pudo guardar el ticket.",
                });
            } catch (error) {
                throw error instanceof ApiError
                    ? error
                    : new Error("No hay conexión con el Sistema. Inténtalo de nuevo.");
            }
        },
        // Without signal, fail at once and say so instead of waiting.
        networkMode: "always",
        onSuccess: (ticket) => {
            toast.success(ticket.kind === "purchase" ? "Compra guardada." : "Precios guardados.");
            invalidate();
        },
    });
}

export function deleteTicketWithUndo(id: string) {
    removeWithUndo({
        id,
        message: "Ticket eliminado.",
        errorMessage: "No se pudo eliminar el ticket.",
        send: async () => {
            await apiRequest(`/api/v1/market/tickets/${id}`, {
                method: "DELETE",
                fallback: "No se pudo eliminar el ticket.",
            });
            void queryClient.invalidateQueries({ queryKey: marketQueryKey });
        },
    });
}

/** The two lists of the catalog are edited the same way. */
function useCatalogMutation<TInput>(section: "stores" | "products", done: string) {
    const invalidate = useInvalidateMarket();
    return useMutation({
        mutationFn: ({ id, input }: { id: string; input: TInput }) =>
            apiRequest(`/api/v1/market/${section}/${id}`, {
                method: "PUT",
                body: input,
                fallback: "No se pudieron guardar los cambios.",
            }),
        onSuccess: () => {
            toast.success(done);
            invalidate();
        },
    });
}

export function useUpdateStore() {
    return useCatalogMutation<StoreInput>("stores", "Tienda actualizada.");
}

export function useUpdateProduct() {
    return useCatalogMutation<ProductInput>("products", "Producto actualizado.");
}

export function useDeleteCatalogItem(section: "stores" | "products") {
    const invalidate = useInvalidateMarket();
    return useMutation({
        mutationFn: (id: string) =>
            apiRequest(`/api/v1/market/${section}/${id}`, {
                method: "DELETE",
                fallback: "No se pudo eliminar.",
            }),
        onSuccess: () => {
            toast.success(section === "stores" ? "Tienda eliminada." : "Producto eliminado.");
            invalidate();
        },
        onError: (error) => toast.error(error.message),
    });
}
