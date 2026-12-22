import { describe, expect, it } from "vitest";
import { accessForOwner } from "./owner";
import type { SharingGrant } from "@/types/sharing";

const grant: SharingGrant = {
    id: "grant",
    owner_user_id: "ana",
    grantee_user_id: "me",
    access_level: "ping_only",
    can_view: true,
    can_create: false,
    can_edit_tasks: false,
    can_ping: true,
    owner_username: "ana",
    owner_fullname: "Ana Ruiz",
    created_at: "",
    updated_at: "",
};

describe("accessForOwner", () => {
    it("takes permissions from the grant flags", () => {
        expect(accessForOwner("ana", [grant])).toEqual({
            ownerId: "ana",
            name: "Ana Ruiz",
            canCreate: false,
            canEdit: false,
            canPing: true,
        });
    });

    it("returns to the user's own tasks when no grant matches", () => {
        for (const access of [accessForOwner(null, [grant]), accessForOwner("ana", [])]) {
            expect(access).toMatchObject({ ownerId: null, canEdit: true, canPing: false });
        }
    });
});
