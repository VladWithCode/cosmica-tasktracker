import { describe, expect, it } from "vitest";
import { formatFileSize, MAX_MODEL_BYTES, modelFileError } from "./characterModels";

const fileOf = (name: string, size: number) => {
    const file = new File([], name);
    Object.defineProperty(file, "size", { value: size });
    return file;
};

describe("modelFileError", () => {
    it("accepts a GLB up to the limit", () => {
        expect(modelFileError(fileOf("Heroe.GLB", MAX_MODEL_BYTES))).toBeUndefined();
    });

    it("rejects other files and files over the limit", () => {
        expect(modelFileError(fileOf("heroe.gltf", 10))).toBe("Elige un archivo .glb");
        expect(modelFileError(fileOf("heroe.glb", 7.25 * 1024 * 1024))).toBe(
            "El modelo pesa 7.3 MB y el máximo es 5 MB.",
        );
    });
});

describe("formatFileSize", () => {
    it("uses KB below one MB", () => {
        expect(formatFileSize(10)).toBe("1 KB");
        expect(formatFileSize(182_756)).toBe("178 KB");
        expect(formatFileSize(1024 * 1024)).toBe("1 MB");
    });
});
