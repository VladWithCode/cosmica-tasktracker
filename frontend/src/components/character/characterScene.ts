import {
    AnimationClip,
    AnimationMixer,
    Box3,
    DirectionalLight,
    Group,
    HemisphereLight,
    LinearFilter,
    LoopOnce,
    MathUtils,
    Mesh,
    MeshBasicMaterial,
    PerspectiveCamera,
    Scene,
    Texture,
    Vector3,
    WebGLRenderer,
    type Material,
    type Object3D,
} from "three";
import { OrbitControls } from "three/addons/controls/OrbitControls.js";
import { GLTFLoader, type GLTF } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { SMALLEST_STAGE_SCALE } from "@/lib/character";

// This is the only module that may import three.js. Load it with import(), never statically:
// scripts/checkBundle.mjs fails the build when three.js reaches another chunk.

interface CharacterSceneOptions {
    character: ArrayBuffer;
    room: ArrayBuffer;
    animate: boolean;
}

export interface CharacterScene {
    /** Tells the scene how much the page has scaled the container down. Only the character is left at the end. */
    setStageScale: (scale: number) => void;
    dispose: () => void;
}

const CAMERA_DISTANCE = 7;
const MAX_FRAME_SECONDS = 0.1;
// Every character is scaled to the height of the default one, in metres, to fit the room.
const CHARACTER_HEIGHT = 0.985;
// Half the height to show when only the character is left.
const CHARACTER_HALF_HEIGHT = 0.64;
// Size of the character when the room is gone, relative to its final size. It grows the rest in the corner.
const SIZE_WITHOUT_ROOM = 0.75;

// Same light direction as the Blender file, in three.js axes.
const LIGHT = new Vector3(-0.45, 0.62, 0.7).normalize();

export async function createCharacterScene(
    container: HTMLElement,
    { character, room, animate }: CharacterSceneOptions,
): Promise<CharacterScene> {
    const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const [characterModel, roomModel] = await Promise.all([
        loader.parseAsync(character, ""),
        loader.parseAsync(room, ""),
    ]);

    const renderer = new WebGLRenderer({ antialias: true, alpha: true });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    const scene = new Scene();
    const updateCharacter = prepareCharacter(characterModel, animate);
    const setRoomOpacity = prepareRoom(roomModel.scene, animate);
    scene.add(roomModel.scene, fitToRoom(characterModel.scene));
    // Unlit materials, like the ones in the default models, ignore these.
    const sun = new DirectionalLight(0xffffff, 1.8);
    sun.position.copy(LIGHT);
    scene.add(sun, new HemisphereLight(0xffffff, 0xb8a9c9, 1.5));

    const camera = new PerspectiveCamera(24, 1, 1, 20);
    const controls = createControls(camera, renderer.domElement);
    container.append(renderer.domElement);

    let stageScale = 1;
    let halfHeight = CHARACTER_HALF_HEIGHT;
    /**
     * First the character shrinks with the stage while the room fades out. Then the camera zooms in
     * faster than the stage shrinks, so the character grows on screen until it fills the stage.
     * Sizes are relative to the character's size on screen before any scrolling.
     */
    const applyStageScale = () => {
        const finalSize = (SMALLEST_STAGE_SCALE * halfHeight) / CHARACTER_HALF_HEIGHT;
        const sizeWithoutRoom = SIZE_WITHOUT_ROOM * finalSize;
        const size =
            stageScale > sizeWithoutRoom
                ? stageScale
                : MathUtils.mapLinear(
                      stageScale,
                      sizeWithoutRoom,
                      SMALLEST_STAGE_SCALE,
                      sizeWithoutRoom,
                      finalSize,
                  );
        camera.zoom = size / stageScale;
        camera.updateProjectionMatrix();
        setRoomOpacity(MathUtils.clamp(MathUtils.inverseLerp(sizeWithoutRoom, 1, stageScale), 0, 1));
    };

    const resize = () => {
        const { clientWidth: width, clientHeight: height } = container;
        if (width === 0 || height === 0) {
            return;
        }
        renderer.setSize(width, height);
        halfHeight = frameCamera(camera, width / height);
        applyStageScale();
        renderer.render(scene, camera);
    };
    const resizeObserver = new ResizeObserver(resize);
    resizeObserver.observe(container);
    resize();

    let lastTime = 0;
    const drawFrame = (time: number) => {
        updateCharacter(lastTime ? Math.min((time - lastTime) / 1000, MAX_FRAME_SECONDS) : 0);
        lastTime = time;
        controls.update();
        renderer.render(scene, camera);
    };
    const visibilityObserver = new IntersectionObserver((entries) => {
        lastTime = 0;
        renderer.setAnimationLoop(entries.at(-1)?.isIntersecting ? drawFrame : null);
    });
    visibilityObserver.observe(container);

    return {
        setStageScale: (scale) => {
            stageScale = scale;
            applyStageScale();
        },
        dispose: () => {
            visibilityObserver.disconnect();
            resizeObserver.disconnect();
            renderer.setAnimationLoop(null);
            controls.dispose();
            disposeMeshes(scene);
            renderer.dispose();
            // Browsers allow few live WebGL contexts, so release this one now instead of at garbage collection.
            renderer.forceContextLoss();
            renderer.domElement.remove();
        },
    };
}

function createControls(camera: PerspectiveCamera, canvas: HTMLCanvasElement) {
    const controls = new OrbitControls(camera, canvas);
    controls.enableZoom = false;
    controls.enablePan = false;
    controls.enableDamping = true;
    // The room is open on one side only, and the floor has no underside.
    controls.minAzimuthAngle = -0.6;
    controls.maxAzimuthAngle = 0.6;
    controls.minPolarAngle = Math.PI * 0.33;
    controls.maxPolarAngle = Math.PI * 0.48;
    controls.target.set(0, 0.56, 0);
    camera.position
        .setFromSphericalCoords(CAMERA_DISTANCE, Math.PI * 0.425, 0.06)
        .add(controls.target);
    controls.update();
    // OrbitControls sets "none", which would stop a phone from scrolling the page over the canvas.
    canvas.style.touchAction = "pan-y";
    return controls;
}

/**
 * Wide areas show the whole room. Tall ones crop its sides so the character stays large.
 * Returns half the height that the camera shows, in metres.
 */
function frameCamera(camera: PerspectiveCamera, aspect: number) {
    const halfWidth = MathUtils.mapLinear(MathUtils.clamp(aspect, 0.55, 1), 0.55, 1, 0.98, 1.5);
    const halfHeight = Math.max(1.12, halfWidth / aspect);
    camera.aspect = aspect;
    camera.fov = MathUtils.radToDeg(2 * Math.atan(halfHeight / CAMERA_DISTANCE));
    return halfHeight;
}

function prepareCharacter({ animations, scene }: GLTF, animate: boolean) {
    forEachMesh(scene, (mesh, material) => {
        mesh.frustumCulled = false; // Its bounds do not follow the skeleton.
        mesh.renderOrder = 3; // After the room, which shows through soft edges such as hair.
        applyCelShading(material);
    });

    const mixer = new AnimationMixer(scene);
    const idle = findClip(animations, "Idle") ?? animations[0];
    if (idle) {
        mixer.clipAction(idle).play();
    }
    const blinkClip = findClip(animations, "Blink");
    const blink = blinkClip && mixer.clipAction(blinkClip).setLoop(LoopOnce, 1);
    mixer.update(0);

    let secondsToBlink = 1.5;
    return (seconds: number) => {
        if (!animate) {
            return;
        }
        secondsToBlink -= seconds;
        if (secondsToBlink <= 0) {
            blink?.reset().play();
            secondsToBlink = Math.random() < 0.15 ? 0.45 : 2.2 + Math.random() * 3;
        }
        mixer.update(seconds);
    };
}

function findClip(clips: AnimationClip[], name: string): AnimationClip | undefined {
    return clips.find((clip) => clip.name.toLowerCase() === name.toLowerCase());
}

/** Stands the character on the middle of the rug, at the height that the camera expects. */
function fitToRoom(character: Object3D) {
    character.updateMatrixWorld(true);
    const bounds = new Box3().setFromObject(character, true);
    const size = bounds.getSize(new Vector3());
    if (!(size.y > 0)) {
        throw new Error("The character has no visible geometry");
    }
    const center = bounds.getCenter(new Vector3());
    const scale = CHARACTER_HEIGHT / size.y;
    const fitted = new Group();
    fitted.add(character);
    fitted.scale.setScalar(scale);
    fitted.position.set(-center.x * scale, -bounds.min.y * scale, -center.z * scale);
    return fitted;
}

/** Returns a function that sets the opacity of the whole room. */
function prepareRoom(room: Object3D, animate: boolean) {
    const materials: Material[] = [];
    forEachMesh(room, (mesh, material) => {
        materials.push(material);
        // Set once at the start: changing it later would compile the shaders again during a scroll.
        material.transparent = true;
        const isLightHalo = mesh.geometry.hasAttribute("uv1");
        // Outlines are black shells behind the walls. Drawn after them, they do not show through a fading room.
        const isOutline = !hasMap(material);
        mesh.renderOrder = isLightHalo ? 2 : isOutline ? 1 : 0;
        if (isLightHalo && animate) {
            applyFlicker(mesh, material);
        }
        applyCelShading(material);
    });
    room.traverse((node) => {
        node.updateMatrix();
        node.matrixAutoUpdate = false;
    });
    return (opacity: number) => {
        room.visible = opacity > 0;
        for (const material of materials) {
            material.opacity = opacity;
        }
    };
}

/**
 * Two-tone cel shading for the materials named "..._Toon". Other materials keep their own look.
 * The palette texture has one colour per column and these rows, by V:
 * lit colour (0.875), shaded colour (0.625), light threshold and edge softness (0.375).
 */
function applyCelShading(material: Material) {
    if (!hasMap(material) || !material.name.endsWith("_Toon") || material.userData.isCelShaded) {
        return;
    }
    material.userData.isCelShaded = true;
    material.map.generateMipmaps = false;
    material.map.minFilter = LinearFilter;
    material.map.needsUpdate = true;
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uLight = { value: LIGHT };
        shader.vertexShader = shader.vertexShader
            .replace("#include <common>", "#include <common>\nvarying vec3 vCelNormal;")
            .replace(
                "#include <project_vertex>",
                `#include <project_vertex>
                #ifdef USE_SKINNING
                    vCelNormal = transformedNormal;
                #else
                    vCelNormal = normalMatrix * normal; // three.js skips normals for static unlit meshes.
                #endif`,
            );
        shader.fragmentShader = shader.fragmentShader
            .replace(
                "#include <common>",
                "#include <common>\nvarying vec3 vCelNormal;\nuniform vec3 uLight;",
            )
            .replace(
                "#include <map_fragment>",
                `vec3 celLit = texture2D(map, vec2(vMapUv.x, 0.875)).rgb;
                vec3 celShade = texture2D(map, vec2(vMapUv.x, 0.625)).rgb;
                vec2 celEdge = texture2D(map, vec2(vMapUv.x, 0.375)).rg;
                float celThreshold = celEdge.r * 2.0 - 1.0;
                float celSoft = max(celEdge.g * 0.25, 0.001);
                float celLight = dot(normalize(vCelNormal), normalize((viewMatrix * vec4(uLight, 0.0)).xyz));
                diffuseColor.rgb *= mix(celShade, celLit, clamp((celLight - celThreshold + celSoft) / (2.0 * celSoft), 0.0, 1.0));`,
            );
    };
    material.needsUpdate = true;
}

/** Slow flicker for the light halos. The second UV set holds each light's phase and flicker depth. */
function applyFlicker(mesh: Mesh, material: Material) {
    const time = { value: 0 };
    material.onBeforeCompile = (shader) => {
        shader.uniforms.uTime = time;
        shader.vertexShader = shader.vertexShader
            .replace(
                "#include <common>",
                "#include <common>\nattribute vec2 uv1;\nuniform float uTime;\nvarying float vGlow;",
            )
            .replace(
                "#include <project_vertex>",
                `#include <project_vertex>
                float wave = 0.6 * sin(uTime * 0.9 + uv1.x) + 0.4 * sin(uTime * 2.1 + uv1.x * 1.7);
                vGlow = 1.0 - (1.0 - uv1.y) * (0.5 - 0.5 * wave); // glTF flips V, so depth = 1 - v.`,
            );
        shader.fragmentShader = shader.fragmentShader
            .replace("#include <common>", "#include <common>\nvarying float vGlow;")
            .replace(
                "#include <map_fragment>",
                "#include <map_fragment>\ndiffuseColor.a *= vGlow;",
            );
    };
    material.needsUpdate = true;
    mesh.onBeforeRender = () => {
        time.value = performance.now() / 1000;
    };
}

function forEachMesh(
    root: Object3D,
    visit: (mesh: Mesh, material: Material) => void,
) {
    root.traverse((node) => {
        if (node instanceof Mesh) {
            visit(node, node.material as Material); // GLTFLoader gives each mesh a single material.
        }
    });
}

function hasMap(material: Material): material is MeshBasicMaterial & { map: Texture } {
    return material instanceof MeshBasicMaterial && material.map !== null;
}

function disposeMeshes(root: Object3D) {
    forEachMesh(root, (mesh, material) => {
        mesh.geometry.dispose();
        for (const value of Object.values(material)) {
            if (value instanceof Texture) {
                value.dispose();
            }
        }
        material.dispose();
    });
}
