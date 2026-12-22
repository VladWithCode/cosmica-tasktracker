# Character models

A superadmin can give an account its own 3D character. Accounts without one use the default character.

## Assign a model

1. Sign in as the superadmin (the account that `initAdmin` creates).
2. Open **Jugador › Asignar personajes** (`/admin/characters`).
3. Choose the account, pick a `.glb` file and check the preview.
4. **Asignar modelo** saves it. It replaces the previous one. The player sees it the next time they open **Personaje**.

The red button returns the account to the default character and deletes the file.

## What the file needs

| Rule | Detail |
| --- | --- |
| Format | Binary glTF 2.0 (`.glb`), with its textures inside |
| Size | Up to 5 MB |
| Compression | None or Meshopt. Draco and KTX2 are not supported |
| Direction | Facing +Z in glTF, which is -Y in Blender |
| Size and position | Any. The app scales the character to the room and stands it on the rug |
| Animations | Optional. `Idle` loops; `Blink` plays every few seconds. Without `Idle`, the first animation loops |
| Materials | Any that glTF supports. Unlit materials named `..._Toon` get the palette shading of the default character, so use that ending only with that palette |

## Make it lighter

The player downloads the whole file, so compress it before the upload:

```sh
npx @gltf-transform/cli meshopt in.glb out.glb --level high --quantize-position 16
```

## API

| Endpoint | Access | Use |
| --- | --- | --- |
| `GET /api/v1/character/model` | Any account | Its own model, or `204` for the default character |
| `GET /api/v1/admin/characters` | Superadmin | Every account with its model |
| `PUT /api/v1/admin/characters/:userId` | Superadmin | Assign the file in the `model` form field |
| `DELETE /api/v1/admin/characters/:userId` | Superadmin | Return to the default character |
