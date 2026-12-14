import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * EXXA cinematic first-person journey engine.
 *
 * One renderer, one canvas and one deterministic manifest are used per page.
 * The DOM remains the semantic/poster fallback; WebGL only adds depth and motion.
 */

const doc = document;
const root = doc.documentElement;
const prefersReducedMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const coarsePointer = window.matchMedia('(pointer: coarse)').matches;
const saveData = Boolean(navigator.connection?.saveData);
const clamp = (value, min = 0, max = 1) => Math.min(Math.max(value, min), max);
const lerp = (a, b, amount) => a + (b - a) * amount;
const smoothstep = value => {
    const x = clamp(value);
    return x * x * (3 - 2 * x);
};
const dampFactor = (speed, delta) => 1 - Math.exp(-speed * delta);
const vec = values => new THREE.Vector3(values[0], values[1], values[2]);
const STATIC_ROOT = new URL('../', import.meta.url);
const assetUrl = path => new URL(path, STATIC_ROOT).href;

const CINEMATIC_ASSETS = Object.freeze({
    robotHead: assetUrl('models/home/SciFiHelmet.gltf'),
    spaceBackground: assetUrl('images/journey/cosmos-panorama.webp'),
    spaceBackgroundMobile: assetUrl('images/journey/mobile/cosmos-panorama.webp'),
    roadEnvironment: assetUrl('hdr/narrow-moonlit-road-1k.hdr'),
    asphalt: Object.freeze({
        albedo: assetUrl('textures/road/asphalt-albedo.jpg'),
        normal: assetUrl('textures/road/asphalt-normal.jpg'),
        roughness: assetUrl('textures/road/asphalt-roughness.jpg'),
        ao: assetUrl('textures/road/asphalt-ao.jpg'),
    }),
    caseBackgrounds: Object.freeze({
        bazarfootball: assetUrl('images/caseworlds/bazarfootball.webp'),
        'sca-net-change-detection': assetUrl('images/caseworlds/sca-net-change-detection.webp'),
        'stylegan-face-aging': assetUrl('images/caseworlds/stylegan-face-aging.webp'),
        'ros-slam-navigation': assetUrl('images/caseworlds/ros-slam-navigation.webp'),
        'speaker-recognition': assetUrl('images/caseworlds/speaker-recognition.webp'),
        'medical-record-ai': assetUrl('images/caseworlds/medical-record-ai.webp'),
        'face-attendance-access': assetUrl('images/caseworlds/face-attendance-access.webp'),
        'anesthesia-assistant': assetUrl('images/caseworlds/anesthesia-assistant.webp'),
    }),
});

const QUALITY_PROFILES = Object.freeze({
    low: Object.freeze({ pixelRatio: 1, fps: 30, particles: .42, segments: .52, shadows: false }),
    medium: Object.freeze({ pixelRatio: 1.25, fps: 50, particles: .72, segments: .76, shadows: false }),
    high: Object.freeze({ pixelRatio: 1.55, fps: 60, particles: 1, segments: 1, shadows: true }),
});

function selectQuality() {
    const memory = Number(navigator.deviceMemory || 8);
    const cores = Number(navigator.hardwareConcurrency || 8);
    if (saveData || coarsePointer || window.innerWidth < 760 || memory <= 4 || cores <= 4) return 'low';
    if (window.innerWidth < 1380 || memory < 8 || cores < 8) return 'medium';
    return 'high';
}

function manifest({
    slug,
    tone,
    accent,
    fog,
    fogDensity,
    exposure = 1.08,
    fov = 52,
    path,
    look,
    chapters,
    uiThresholds,
    poster,
    builder,
}) {
    return Object.freeze({
        slug,
        tone,
        accent,
        fog,
        fogDensity,
        exposure,
        fov,
        path: Object.freeze(path.map(point => Object.freeze(point))),
        look: Object.freeze((look || path.map(([x, y, z]) => [x, y, z - 9])).map(point => Object.freeze(point))),
        chapters: Object.freeze(chapters.map(chapter => Object.freeze(chapter))),
        uiThresholds: Object.freeze(uiThresholds || chapters.map(chapter => chapter.at)),
        poster,
        builder,
        quality: QUALITY_PROFILES,
    });
}

const HOME_MANIFEST = manifest({
    slug: 'home',
    tone: 'cosmos',
    accent: '#9effa1',
    fog: '#020205',
    fogDensity: .013,
    exposure: 1.12,
    fov: 50,
    path: [
        [0, .2, 18], [-1.2, .6, 3], [2.4, .8, -22], [-1.2, .2, -45],
        [0, .8, -63], [.4, 1.1, -79], [-1.3, .2, -105], [1.4, -.3, -137],
        [-.8, .15, -168], [0, 0, -198],
    ],
    look: [
        [-.4, .2, 5], [1.2, .4, -10], [-1, .2, -34], [0, .8, -56],
        [0, 1, -72], [-.5, .4, -91], [.8, -.1, -120], [-.6, 0, -153],
        [0, 0, -185], [0, 0, -214],
    ],
    chapters: [
        { at: 0, id: 'galaxy' },
        { at: .17, id: 'planets' },
        { at: .35, id: 'robot' },
        { at: .51, id: 'brain' },
        { at: .69, id: 'circuits' },
        { at: .88, id: 'archive' },
    ],
    uiThresholds: [.08, .31, .55, .78],
    poster: 'images/journey/cosmos.webp',
    builder: 'home',
});

const CASE_MANIFESTS = Object.freeze({
    'traffic-sign-recognition': manifest({
        slug: 'traffic-sign-recognition', tone: 'adas', accent: '#ffdc70', fog: '#080806', fogDensity: .02, exposure: 1.05, fov: 58,
        path: [[0, -.15, 13], [.15, -.1, -8], [-.55, 0, -34], [.65, .08, -64], [-.3, .15, -94], [0, .1, -130]],
        look: [[0, -.1, 2], [-.35, 0, -22], [.4, .05, -49], [-.25, .08, -79], [0, .1, -112], [0, .1, -145]],
        chapters: [{ at: 0, id: 'windshield' }, { at: .25, id: 'signs' }, { at: .56, id: 'detection' }, { at: .82, id: 'perception' }],
        poster: 'images/caseworlds/traffic-sign-recognition.webp', builder: 'road',
    }),
    bazarfootball: manifest({
        slug: 'bazarfootball', tone: 'football', accent: '#6dff8a', fog: '#041008', fogDensity: .018, exposure: 1.08, fov: 56,
        path: [[0, .1, 15], [-.5, .15, -8], [.65, .1, -35], [0, .7, -62], [-2.2, 1.1, -91], [1.8, 1.4, -124], [0, 1.8, -153]],
        look: [[0, .2, 2], [.45, .15, -22], [-.2, .4, -51], [0, .9, -78], [1.4, 1.1, -108], [0, 1.4, -140], [0, 1.5, -170]],
        chapters: [{ at: 0, id: 'tunnel' }, { at: .23, id: 'roles' }, { at: .5, id: 'stadium' }, { at: .76, id: 'market-network' }],
        poster: 'images/caseworlds/bazarfootball.webp', builder: 'football',
    }),
    'sca-net-change-detection': manifest({
        slug: 'sca-net-change-detection', tone: 'satellite', accent: '#61d8ff', fog: '#03101a', fogDensity: .011, exposure: 1.12, fov: 54,
        path: [[0, 1, 18], [2, .6, -5], [-2.2, -.8, -31], [.8, -3.4, -60], [2.8, -5.1, -91], [-1.8, -4.2, -124], [0, -2.4, -154]],
        look: [[.8, .5, 4], [-1, -.2, -19], [0, -2.6, -47], [1.5, -4.6, -77], [-1.4, -4.6, -108], [0, -3.1, -142], [0, -2, -172]],
        chapters: [{ at: 0, id: 'satellite' }, { at: .24, id: 'clouds' }, { at: .51, id: 't1-t2' }, { at: .77, id: 'changes' }],
        poster: 'images/caseworlds/sca-net-change-detection.webp', builder: 'satellite',
    }),
    'stylegan-face-aging': manifest({
        slug: 'stylegan-face-aging', tone: 'identity', accent: '#f0a8dc', fog: '#0b0610', fogDensity: .022, exposure: 1.04, fov: 48,
        path: [[0, 0, 14], [.5, .05, -9], [-.45, .1, -34], [.6, -.05, -61], [-.3, .12, -91], [0, .1, -122]],
        look: [[0, 0, 2], [-.3, .1, -23], [.4, 0, -49], [-.2, .1, -77], [0, .1, -108], [0, .1, -138]],
        chapters: [{ at: 0, id: 'aperture' }, { at: .25, id: 'age-rings' }, { at: .52, id: 'identity-thread' }, { at: .8, id: 'latent-lab' }],
        poster: 'images/caseworlds/stylegan-face-aging.webp', builder: 'aging',
    }),
    'ros-slam-navigation': manifest({
        slug: 'ros-slam-navigation', tone: 'robotics', accent: '#75ff82', fog: '#04110a', fogDensity: .026, exposure: 1.06, fov: 62,
        path: [[0, .5, 12], [-1.4, .55, -9], [1.7, .5, -34], [2.5, .55, -60], [-1.8, .55, -87], [.9, .55, -117], [0, .6, -146]],
        look: [[-.5, .45, 0], [1.1, .5, -23], [2, .5, -50], [-1.1, .55, -75], [.7, .5, -105], [0, .6, -134], [0, .6, -162]],
        chapters: [{ at: 0, id: 'sensor' }, { at: .23, id: 'lidar-map' }, { at: .53, id: 'obstacle' }, { at: .78, id: 'replan' }],
        poster: 'images/caseworlds/ros-slam-navigation.webp', builder: 'robotics',
    }),
    'speaker-recognition': manifest({
        slug: 'speaker-recognition', tone: 'voice', accent: '#b6a1ff', fog: '#070611', fogDensity: .022, exposure: 1.08, fov: 57,
        path: [[0, 0, 13], [.7, .15, -8], [-.8, -.1, -33], [1.2, .2, -60], [-1.1, -.15, -88], [.6, .1, -117], [0, 0, -146]],
        look: [[.3, 0, 1], [-.4, 0, -22], [.7, .1, -48], [-.5, 0, -75], [.4, 0, -104], [0, 0, -134], [0, 0, -162]],
        chapters: [{ at: 0, id: 'microphone' }, { at: .24, id: 'telephone' }, { at: .52, id: 'filters' }, { at: .79, id: 'voiceprint' }],
        poster: 'images/caseworlds/speaker-recognition.webp', builder: 'voice',
    }),
    'medical-record-ai': manifest({
        slug: 'medical-record-ai', tone: 'medical', accent: '#4de1c1', fog: '#dcece6', fogDensity: .018, exposure: .98, fov: 52,
        path: [[0, .1, 13], [-.7, .3, -8], [1.1, -.2, -35], [-.8, .2, -63], [.8, .1, -92], [0, .15, -124]],
        look: [[-.2, .1, 1], [.6, 0, -23], [-.4, .1, -51], [.5, .1, -79], [0, .15, -110], [0, .1, -140]],
        chapters: [{ at: 0, id: 'scattered-records' }, { at: .27, id: 'extraction' }, { at: .55, id: 'structured-data' }, { at: .81, id: 'human-review' }],
        poster: 'images/caseworlds/medical-record-ai.webp', builder: 'medical',
    }),
    'face-attendance-access': manifest({
        slug: 'face-attendance-access', tone: 'access', accent: '#ff8166', fog: '#0e0907', fogDensity: .023, exposure: 1.06, fov: 54,
        path: [[0, 0, 14], [.15, 0, -9], [-.25, .05, -36], [.35, 0, -65], [-.2, .08, -94], [0, .1, -126]],
        look: [[0, 0, 2], [-.1, 0, -24], [.2, 0, -52], [-.1, .05, -81], [0, .1, -112], [0, .1, -142]],
        chapters: [{ at: 0, id: 'approach' }, { at: .26, id: 'face-scan' }, { at: .53, id: 'authorization' }, { at: .8, id: 'ledger' }],
        poster: 'images/caseworlds/face-attendance-access.webp', builder: 'access',
    }),
    'anesthesia-assistant': manifest({
        slug: 'anesthesia-assistant', tone: 'anesthesia', accent: '#82f1dc', fog: '#041411', fogDensity: .019, exposure: 1.02, fov: 53,
        path: [[0, .2, 14], [-.6, .2, -8], [.9, .15, -35], [-.5, .35, -63], [.8, .4, -92], [-.4, .35, -121], [0, .3, -150]],
        look: [[-.2, .2, 1], [.5, .2, -23], [-.3, .25, -51], [.5, .35, -79], [-.2, .35, -108], [0, .3, -138], [0, .3, -166]],
        chapters: [{ at: 0, id: 'pre-op' }, { at: .23, id: 'airway' }, { at: .5, id: 'or-cockpit' }, { at: .78, id: 'recovery-handover' }],
        poster: 'images/caseworlds/anesthesia-assistant.webp', builder: 'anesthesia',
    }),
});

const TONE_TO_SLUG = Object.freeze({
    adas: 'traffic-sign-recognition',
    football: 'bazarfootball',
    satellite: 'sca-net-change-detection',
    identity: 'stylegan-face-aging',
    robotics: 'ros-slam-navigation',
    voice: 'speaker-recognition',
    medical: 'medical-record-ai',
    access: 'face-attendance-access',
    anesthesia: 'anesthesia-assistant',
});

function manifestFor(canvas) {
    if (canvas.dataset.threeScene === 'journey') return HOME_MANIFEST;
    const wrapper = canvas.closest('[data-case-journey]');
    const pathSlug = window.location.pathname.match(/\/projects\/([^/]+)/)?.[1];
    const slug = canvas.dataset.threeSlug
        || wrapper?.dataset.journeySlug
        || pathSlug
        || TONE_TO_SLUG[canvas.dataset.threeTone]
        || 'traffic-sign-recognition';
    return CASE_MANIFESTS[slug] || CASE_MANIFESTS[TONE_TO_SLUG[canvas.dataset.threeTone]] || CASE_MANIFESTS['traffic-sign-recognition'];
}

function seededRandom(seed) {
    let state = 2166136261;
    for (let index = 0; index < seed.length; index += 1) {
        state ^= seed.charCodeAt(index);
        state = Math.imul(state, 16777619);
    }
    return () => {
        state += 0x6d2b79f5;
        let value = state;
        value = Math.imul(value ^ value >>> 15, value | 1);
        value ^= value + Math.imul(value ^ value >>> 7, value | 61);
        return ((value ^ value >>> 14) >>> 0) / 4294967296;
    };
}

function color(value, fallback = '#9effa1') {
    try {
        return new THREE.Color(value || fallback);
    } catch {
        return new THREE.Color(fallback);
    }
}

function pbr(value, options = {}) {
    const opacity = options.opacity ?? 1;
    return new THREE.MeshPhysicalMaterial({
        color: value,
        roughness: options.roughness ?? .46,
        metalness: options.metalness ?? .42,
        clearcoat: options.clearcoat ?? .18,
        clearcoatRoughness: options.clearcoatRoughness ?? .32,
        transparent: opacity < 1 || Boolean(options.transparent),
        opacity,
        emissive: options.emissive ?? 0x000000,
        emissiveIntensity: options.emissiveIntensity ?? 0,
        side: options.side ?? THREE.FrontSide,
        depthWrite: options.depthWrite ?? opacity >= .65,
        wireframe: Boolean(options.wireframe),
        blending: options.blending ?? THREE.NormalBlending,
    });
}

function glow(value, opacity = .62) {
    return new THREE.MeshBasicMaterial({
        color: value,
        transparent: true,
        opacity,
        depthWrite: false,
        side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending,
    });
}

function lineMaterial(value, opacity = .55) {
    return new THREE.LineBasicMaterial({
        color: value,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
}

function addLightRig(context, options = {}) {
    const { scene, accent, quality } = context;
    scene.add(new THREE.HemisphereLight(options.sky ?? 0xcbd8ff, options.ground ?? 0x07070a, options.ambient ?? 1.2));

    const key = new THREE.DirectionalLight(options.key ?? 0xffffff, options.keyIntensity ?? 2.4);
    key.position.set(6, 9, 8);
    key.castShadow = quality.shadows;
    if (quality.shadows) {
        key.shadow.mapSize.set(1024, 1024);
        key.shadow.camera.near = .5;
        key.shadow.camera.far = 80;
    }
    scene.add(key);

    const rim = new THREE.PointLight(accent, options.rimIntensity ?? 22, options.rimDistance ?? 52, 2);
    rim.position.set(-5, 3, -12);
    scene.add(rim);

    const fill = new THREE.PointLight(options.fill ?? 0x8f77ff, options.fillIntensity ?? 14, 44, 2);
    fill.position.set(6, -2, -32);
    scene.add(fill);
}

function addPointField(context, options = {}) {
    const {
        count = 900,
        spread = 50,
        startZ = 16,
        depth = 160,
        value = 0xffffff,
        size = .065,
        opacity = .65,
    } = options;
    const total = Math.max(24, Math.round(count * context.quality.particles));
    const positions = new Float32Array(total * 3);
    for (let index = 0; index < total; index += 1) {
        positions[index * 3] = (context.random() - .5) * spread;
        positions[index * 3 + 1] = (context.random() - .5) * spread * .62;
        positions[index * 3 + 2] = startZ - context.random() * depth;
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const points = new THREE.Points(geometry, new THREE.PointsMaterial({
        color: value,
        size,
        sizeAttenuation: true,
        transparent: true,
        opacity,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    }));
    context.world.add(points);
    context.animations.push((elapsed, delta) => {
        points.rotation.z = Math.sin(elapsed * .035) * .025;
        points.rotation.y += delta * .0025;
    });
    return points;
}

function addTube(context, points, radius, value, options = {}) {
    const curve = points instanceof THREE.Curve ? points : new THREE.CatmullRomCurve3(points.map(vec), false, 'catmullrom', .35);
    const segments = Math.max(18, Math.round((options.segments ?? 72) * context.quality.segments));
    const geometry = new THREE.TubeGeometry(curve, segments, radius, options.radialSegments ?? 8, Boolean(options.closed));
    const mesh = new THREE.Mesh(geometry, options.material || pbr(value, options));
    mesh.castShadow = context.quality.shadows && Boolean(options.castShadow);
    mesh.receiveShadow = context.quality.shadows && Boolean(options.receiveShadow);
    context.world.add(mesh);
    return mesh;
}

function addRing(context, position, radius, value, options = {}) {
    const geometry = new THREE.TorusGeometry(
        radius,
        options.thickness ?? .035,
        Math.max(6, Math.round(10 * context.quality.segments)),
        Math.max(28, Math.round((options.segments ?? 84) * context.quality.segments))
    );
    const ring = new THREE.Mesh(geometry, options.material || pbr(value, {
        roughness: .18,
        metalness: .62,
        opacity: options.opacity ?? .68,
        emissive: value,
        emissiveIntensity: options.emissiveIntensity ?? 1.6,
        depthWrite: false,
    }));
    ring.position.copy(vec(position));
    ring.rotation.set(...(options.rotation || [0, 0, 0]));
    context.world.add(ring);
    if (options.spin) {
        context.animations.push((elapsed, delta) => {
            ring.rotation.z += delta * options.spin;
            ring.rotation.y += delta * options.spin * .28;
        });
    }
    return ring;
}

function addFrame(context, position, size, value, options = {}) {
    const geometry = new THREE.BoxGeometry(size[0], size[1], size[2] ?? .08);
    const edges = new THREE.EdgesGeometry(geometry);
    geometry.dispose();
    const frame = new THREE.LineSegments(edges, lineMaterial(value, options.opacity ?? .5));
    frame.position.copy(vec(position));
    frame.rotation.set(...(options.rotation || [0, 0, 0]));
    context.world.add(frame);
    return frame;
}

function addPanel(context, position, size, value, options = {}) {
    const panel = new THREE.Mesh(
        new THREE.BoxGeometry(size[0], size[1], size[2] ?? .06),
        options.material || pbr(value, {
            roughness: options.roughness ?? .32,
            metalness: options.metalness ?? .5,
            opacity: options.opacity ?? .72,
            emissive: options.emissive ?? value,
            emissiveIntensity: options.emissiveIntensity ?? .22,
            depthWrite: options.depthWrite,
            transparent: options.transparent,
        })
    );
    panel.position.copy(vec(position));
    panel.rotation.set(...(options.rotation || [0, 0, 0]));
    panel.castShadow = context.quality.shadows && Boolean(options.castShadow);
    panel.receiveShadow = context.quality.shadows && Boolean(options.receiveShadow);
    context.world.add(panel);
    return panel;
}

function addGridFloor(context, length, width, y, z, value, options = {}) {
    const floor = new THREE.Mesh(
        new THREE.PlaneGeometry(width, length, Math.round(width), Math.max(12, Math.round(length / 3))),
        pbr(options.floorColor ?? 0x101216, {
            roughness: options.roughness ?? .84,
            metalness: options.metalness ?? .08,
            opacity: options.opacity ?? .92,
            emissive: options.floorColor ?? 0x101216,
            emissiveIntensity: .03,
        })
    );
    floor.rotation.x = -Math.PI / 2;
    floor.position.set(0, y, z);
    if (options.name) floor.name = options.name + '-surface';
    floor.receiveShadow = context.quality.shadows;
    context.world.add(floor);

    const grid = new THREE.GridHelper(Math.max(length, width), Math.max(12, Math.round(length / 3)), value, value);
    grid.position.set(0, y + .018, z);
    grid.material.transparent = true;
    grid.material.opacity = options.gridOpacity ?? .15;
    grid.material.depthWrite = false;
    if (options.name) grid.name = options.name + '-grid';
    context.world.add(grid);
    return floor;
}

function addPortalSequence(context, options = {}) {
    const {
        startZ = -10,
        endZ = -120,
        count = 10,
        radius = 4,
        value = context.accent,
        alternate = 0x8f77ff,
        shape = 'ring',
    } = options;
    for (let index = 0; index < count; index += 1) {
        const amount = count === 1 ? 0 : index / (count - 1);
        const z = lerp(startZ, endZ, amount);
        const scale = radius * (1 + Math.sin(index * 1.7) * .07);
        if (shape === 'frame') {
            addFrame(context, [0, 0, z], [scale * 1.7, scale * 1.1, .08], index % 3 === 1 ? alternate : value, { opacity: .28 + amount * .32 });
        } else {
            const ring = addRing(context, [0, 0, z], scale, index % 3 === 1 ? alternate : value, {
                opacity: .2 + amount * .42,
                thickness: .025 + amount * .025,
                rotation: [0, 0, index * .18],
                spin: (index % 2 ? -1 : 1) * (.018 + index * .002),
            });
            ring.scale.y = .72 + (index % 2) * .08;
        }
    }
}

function proceduralSurface(context, base, veins, highlight, seedSuffix = 'surface') {
    const size = context.quality === QUALITY_PROFILES.low ? 128 : 256;
    const canvas = doc.createElement('canvas');
    canvas.width = size;
    canvas.height = size;
    const brush = canvas.getContext('2d', { alpha: false });
    const random = seededRandom(context.manifest.slug + ':' + seedSuffix);
    brush.fillStyle = color(base).getStyle();
    brush.fillRect(0, 0, size, size);

    const haze = brush.createRadialGradient(size * .35, size * .28, 0, size * .5, size * .5, size * .75);
    haze.addColorStop(0, color(highlight).getStyle());
    haze.addColorStop(.38, color(base).getStyle());
    haze.addColorStop(1, color(veins).getStyle());
    brush.globalAlpha = .48;
    brush.fillStyle = haze;
    brush.fillRect(0, 0, size, size);

    brush.globalCompositeOperation = 'screen';
    for (let index = 0; index < 145; index += 1) {
        const x = random() * size;
        const y = random() * size;
        const radius = 2 + random() * size * .13;
        brush.globalAlpha = .018 + random() * .1;
        brush.fillStyle = index % 4 ? color(veins).getStyle() : color(highlight).getStyle();
        brush.beginPath();
        brush.ellipse(x, y, radius * (1.4 + random() * 2.6), radius * (.18 + random() * .55), random() * Math.PI, 0, Math.PI * 2);
        brush.fill();
    }

    brush.globalCompositeOperation = 'multiply';
    brush.lineCap = 'round';
    for (let index = 0; index < 54; index += 1) {
        brush.globalAlpha = .05 + random() * .14;
        brush.strokeStyle = color(veins).getStyle();
        brush.lineWidth = .5 + random() * 3;
        brush.beginPath();
        const y = random() * size;
        brush.moveTo(-20, y);
        for (let point = 0; point < 6; point += 1) {
            brush.bezierCurveTo(
                point * size / 5 + random() * 38,
                y + (random() - .5) * 54,
                point * size / 5 + random() * 42,
                y + (random() - .5) * 70,
                (point + 1) * size / 5 + 24,
                y + (random() - .5) * 36
            );
        }
        brush.stroke();
    }
    brush.globalAlpha = 1;
    brush.globalCompositeOperation = 'source-over';

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.wrapS = THREE.RepeatWrapping;
    texture.wrapT = THREE.RepeatWrapping;
    texture.anisotropy = Math.min(8, context.renderer.capabilities.getMaxAnisotropy?.() || 1);
    return texture;
}

function radialSpriteTexture() {
    const canvas = doc.createElement('canvas');
    canvas.width = 128;
    canvas.height = 128;
    const brush = canvas.getContext('2d');
    const gradient = brush.createRadialGradient(64, 64, 0, 64, 64, 64);
    gradient.addColorStop(0, 'rgba(255,255,255,.96)');
    gradient.addColorStop(.12, 'rgba(255,255,255,.5)');
    gradient.addColorStop(.48, 'rgba(255,255,255,.1)');
    gradient.addColorStop(1, 'rgba(255,255,255,0)');
    brush.fillStyle = gradient;
    brush.fillRect(0, 0, 128, 128);
    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    return texture;
}

function roadSignTexture(type = 'speed') {
    const canvas = doc.createElement('canvas');
    canvas.width = 512;
    canvas.height = 512;
    const brush = canvas.getContext('2d');
    brush.clearRect(0, 0, 512, 512);
    brush.textAlign = 'center';
    brush.textBaseline = 'middle';
    brush.lineJoin = 'round';

    if (type === 'warning' || type === 'construction') {
        brush.beginPath();
        brush.moveTo(256, 38);
        brush.lineTo(468, 438);
        brush.lineTo(44, 438);
        brush.closePath();
        brush.fillStyle = '#f8f4df';
        brush.fill();
        brush.lineWidth = 30;
        brush.strokeStyle = '#ef4343';
        brush.stroke();
        brush.fillStyle = '#171719';
        brush.font = '900 235px system-ui, sans-serif';
        brush.fillText(type === 'construction' ? '!' : '↝', 256, 292);
    } else if (type === 'direction') {
        brush.beginPath();
        brush.arc(256, 256, 214, 0, Math.PI * 2);
        brush.fillStyle = '#1757b5';
        brush.fill();
        brush.fillStyle = '#fff';
        brush.font = '900 270px system-ui, sans-serif';
        brush.fillText('↑', 256, 267);
    } else {
        brush.beginPath();
        brush.arc(256, 256, 212, 0, Math.PI * 2);
        brush.fillStyle = '#f8f4df';
        brush.fill();
        brush.lineWidth = 34;
        brush.strokeStyle = '#e83f3f';
        brush.stroke();
        brush.fillStyle = '#111216';
        brush.font = '800 190px system-ui, sans-serif';
        brush.fillText('60', 256, 265);
    }

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    texture.anisotropy = 4;
    return texture;
}

function addVolumetricField(context, options = {}) {
    const count = Math.max(4, Math.round((options.count ?? 18) * context.quality.particles));
    const texture = radialSpriteTexture();
    const palette = options.palette || [context.accent, color(0x8f77ff), color(0x61d8ff)];
    const group = new THREE.Group();
    for (let index = 0; index < count; index += 1) {
        const material = new THREE.SpriteMaterial({
            map: texture,
            color: palette[index % palette.length],
            transparent: true,
            opacity: (options.opacity ?? .075) * (.45 + context.random() * .9),
            depthWrite: false,
            depthTest: true,
            blending: THREE.AdditiveBlending,
        });
        const sprite = new THREE.Sprite(material);
        const scale = (options.scale ?? 18) * (.45 + context.random() * 1.2);
        sprite.scale.set(scale * (1.2 + context.random()), scale, 1);
        sprite.position.set(
            (context.random() - .5) * (options.spreadX ?? 52),
            (context.random() - .5) * (options.spreadY ?? 26),
            (options.startZ ?? 10) - context.random() * (options.depth ?? 175)
        );
        sprite.userData.phase = context.random() * Math.PI * 2;
        group.add(sprite);
        context.animations.push(elapsed => {
            material.opacity = (options.opacity ?? .075) * (.66 + Math.sin(elapsed * .18 + sprite.userData.phase) * .16);
        });
    }
    context.world.add(group);
    return group;
}

function addCameraStreaks(context, options = {}) {
    const count = Math.max(18, Math.round((options.count ?? 72) * context.quality.particles));
    const positions = new Float32Array(count * 6);
    for (let index = 0; index < count; index += 1) {
        const radius = .55 + context.random() * 7;
        const angle = context.random() * Math.PI * 2;
        const z = -.8 - context.random() * 17;
        const x = Math.cos(angle) * radius;
        const y = Math.sin(angle) * radius * .58;
        positions[index * 6] = x;
        positions[index * 6 + 1] = y;
        positions[index * 6 + 2] = z;
        positions[index * 6 + 3] = x * 1.025;
        positions[index * 6 + 4] = y * 1.025;
        positions[index * 6 + 5] = z - (.18 + context.random() * 1.4);
    }
    const geometry = new THREE.BufferGeometry();
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    const material = lineMaterial(options.value ?? 0xd9f7ff, options.opacity ?? .12);
    const streaks = new THREE.LineSegments(geometry, material);
    streaks.frustumCulled = false;
    streaks.renderOrder = 980;
    context.camera.add(streaks);
    context.animations.push((elapsed, delta, progress) => {
        const speed = .8 + Math.abs(Math.sin(progress * Math.PI * 7)) * 2.8;
        streaks.position.z = (streaks.position.z + delta * speed) % 2;
        material.opacity = (options.opacity ?? .12) * (.65 + Math.sin(elapsed * 1.7) * .2);
    });
    return streaks;
}

function addFirstPersonFrame(context, options = {}) {
    const group = new THREE.Group();
    group.name = 'first-person-frame:' + context.manifest.slug;
    const material = new THREE.MeshBasicMaterial({
        color: options.color ?? 0x090c10,
        transparent: true,
        opacity: options.opacity ?? .72,
        depthTest: false,
        depthWrite: false,
    });
    const accentMaterial = new THREE.MeshBasicMaterial({
        color: options.accent ?? context.accent,
        transparent: true,
        opacity: options.accentOpacity ?? .32,
        depthTest: false,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    });
    const addBar = (size, position, rotation = [0, 0, 0], barMaterial = material) => {
        const bar = new THREE.Mesh(new THREE.BoxGeometry(...size), barMaterial);
        bar.position.set(...position);
        bar.rotation.set(...rotation);
        bar.renderOrder = 1000;
        group.add(bar);
        return bar;
    };
    addBar([4.2, options.bottomHeight ?? .2, .035], [0, -1.55, -2.25], [Math.PI * .06, 0, 0]);
    addBar([.16, 3.6, .035], [-2.46, 0, -2.25], [0, 0, options.pillarAngle ?? -.13]);
    addBar([.16, 3.6, .035], [2.46, 0, -2.25], [0, 0, -(options.pillarAngle ?? -.13)]);
    addBar([1.1, .018, .022], [0, -1.29, -2.2], [0, 0, 0], accentMaterial);
    group.scale.setScalar(options.scale ?? 1);
    context.camera.add(group);
    return group;
}

function buildHome(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { ambient: .72, rimIntensity: 28, fillIntensity: 18 });
    addPointField(context, { count: 4200, spread: 104, startZ: 34, depth: 276, size: quality === QUALITY_PROFILES.low ? .055 : .072, opacity: .88 });
    addPointField(context, { count: 980, spread: 46, startZ: 28, depth: 244, value: accent, size: .034, opacity: .32 });
    addVolumetricField(context, {
        count: 28,
        startZ: 16,
        depth: 228,
        spreadX: 74,
        spreadY: 36,
        scale: 24,
        opacity: .09,
        palette: [color(0x4169e1), color(0x9a55ff), accent, color(0x2bd9ff)],
    });
    addCameraStreaks(context, { count: 110, opacity: .18, value: 0xdff7ff });

    const planetSpecs = [
        { p: [-9.4, 1.1, -3], r: 4.2, c: 0x263449, atmosphere: 0x61d8ff },
        { p: [8.5, 3, -22], r: 3, c: 0x4e394f, atmosphere: 0xb98cff, ring: true },
        { p: [-9.8, -5.5, -37], r: 5.6, c: 0x283329, atmosphere: accent },
        { p: [7.6, -2.8, -48], r: 2.1, c: 0x44362d, atmosphere: 0xffc36d },
    ];
    planetSpecs.forEach((spec, index) => {
        const surface = proceduralSurface(
            context,
            spec.c,
            index % 2 ? 0x0d1322 : 0x111719,
            spec.atmosphere,
            'planet-' + index
        );
        const planet = new THREE.Mesh(
            new THREE.SphereGeometry(spec.r, Math.round(58 * quality.segments), Math.round(38 * quality.segments)),
            new THREE.MeshStandardMaterial({
                color: 0xffffff,
                map: surface,
                bumpMap: surface,
                bumpScale: .14 + index * .025,
                roughness: .82,
                metalness: .015,
            })
        );
        planet.position.copy(vec(spec.p));
        planet.castShadow = quality.shadows;
        world.add(planet);
        const atmosphere = new THREE.Mesh(
            new THREE.SphereGeometry(spec.r * 1.035, Math.round(34 * quality.segments), Math.round(22 * quality.segments)),
            glow(spec.atmosphere, .1)
        );
        atmosphere.material.side = THREE.BackSide;
        atmosphere.position.copy(planet.position);
        world.add(atmosphere);
        if (spec.ring) {
            const ring = new THREE.Mesh(new THREE.RingGeometry(spec.r * 1.3, spec.r * 2.05, 96), glow(spec.atmosphere, .18));
            ring.position.copy(planet.position);
            ring.rotation.set(Math.PI / 2.35, 0, -.24);
            world.add(ring);
        }
        context.animations.push((elapsed, delta) => {
            planet.rotation.y += delta * (.018 + index * .006);
            atmosphere.material.opacity = .075 + Math.sin(elapsed * .35 + index) * .018;
        });
    });

    // A real luminous anchor gives the planets readable form and depth.
    const stellarCore = new THREE.Mesh(
        new THREE.SphereGeometry(1.7, 32, 22),
        new THREE.MeshBasicMaterial({ color: 0xfff1ca })
    );
    stellarCore.position.set(15, 8, -55);
    world.add(stellarCore);
    const coronaTexture = radialSpriteTexture();
    const corona = new THREE.Sprite(new THREE.SpriteMaterial({
        map: coronaTexture,
        color: 0xffc76b,
        transparent: true,
        opacity: .72,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
    }));
    corona.position.copy(stellarCore.position);
    corona.scale.set(15, 15, 1);
    world.add(corona);
    const starLight = new THREE.PointLight(0xffd9a3, quality === QUALITY_PROFILES.low ? 26 : 48, 92, 1.6);
    starLight.position.copy(stellarCore.position);
    world.add(starLight);
    context.animations.push(elapsed => {
        const pulse = 14.2 + Math.sin(elapsed * .72) * .8;
        corona.scale.set(pulse, pulse, 1);
    });

    // Near asteroids cross the lens at different depths, making translation
    // unmistakable even before the first planet is passed.
    const asteroidMaterial = pbr(0x34353b, { roughness: .96, metalness: .04 });
    for (let index = 0; index < Math.round(48 * quality.particles); index += 1) {
        const asteroid = new THREE.Mesh(
            new THREE.IcosahedronGeometry(.08 + random() * .42, quality === QUALITY_PROFILES.low ? 0 : 1),
            asteroidMaterial.clone()
        );
        asteroid.scale.set(1 + random() * 1.9, .55 + random(), .7 + random() * 1.2);
        asteroid.position.set((random() - .5) * 24, (random() - .5) * 13, 12 - random() * 58);
        asteroid.rotation.set(random() * Math.PI, random() * Math.PI, random() * Math.PI);
        asteroid.userData.spin = new THREE.Vector3((random() - .5) * .2, (random() - .5) * .2, (random() - .5) * .2);
        world.add(asteroid);
        context.animations.push((elapsed, delta) => {
            asteroid.rotation.x += asteroid.userData.spin.x * delta;
            asteroid.rotation.y += asteroid.userData.spin.y * delta;
            asteroid.rotation.z += asteroid.userData.spin.z * delta;
        });
    }

    // The robotic head is an architectural portal: the camera passes through its open cranial aperture.
    const robot = new THREE.Group();
    robot.name = 'procedural-robot';
    robot.position.set(0, .4, -66);
    const titanium = pbr(0x242a32, { roughness: .22, metalness: .92, clearcoat: .68, emissive: accent, emissiveIntensity: .06 });
    [-1, 1].forEach(side => {
        const temple = new THREE.Mesh(new THREE.SphereGeometry(4.8, Math.round(34 * quality.segments), Math.round(24 * quality.segments), 0, Math.PI, .2, Math.PI * .72), titanium.clone());
        temple.scale.set(.48, 1, .7);
        temple.position.set(side * 3.7, .6, 0);
        temple.rotation.y = side * Math.PI / 2;
        robot.add(temple);
        const eye = new THREE.Mesh(new THREE.BoxGeometry(1.3, .22, .18), pbr(accent, { roughness: .12, metalness: .2, emissive: accent, emissiveIntensity: 4 }));
        eye.position.set(side * 1.8, .1, 3.4);
        eye.rotation.z = side * -.07;
        robot.add(eye);
    });
    const jaw = new THREE.Mesh(new THREE.BoxGeometry(6.2, 1.1, 3.4), titanium.clone());
    jaw.position.set(0, -3.45, .1);
    robot.add(jaw);
    const cranialPortal = new THREE.Mesh(new THREE.TorusGeometry(3.35, .13, 12, 96), pbr(accent, { roughness: .14, metalness: .7, emissive: accent, emissiveIntensity: 3, opacity: .82, depthWrite: false }));
    cranialPortal.position.set(0, 1.25, 1.05);
    robot.add(cranialPortal);

    // Layered facial armour, temple actuators and cranial ribs turn the portal
    // into an architectural robot rather than a floating icon.
    for (let index = 0; index < 7; index += 1) {
        const amount = index / 6;
        const rib = new THREE.Mesh(
            new THREE.TorusGeometry(3.45 - amount * .35, .07 + amount * .018, 8, 54, Math.PI * 1.48),
            pbr(index % 2 ? 0x4a525e : 0x262d37, {
                roughness: .2,
                metalness: .94,
                emissive: index % 3 ? 0x000000 : accent,
                emissiveIntensity: .35,
            })
        );
        rib.position.set(0, 1.2 + amount * .1, .65 - index * .42);
        rib.rotation.set(Math.PI / 2, 0, Math.PI * .255);
        robot.add(rib);
    }
    [-1, 1].forEach(side => {
        for (let index = 0; index < 5; index += 1) {
            const plate = new THREE.Mesh(
                new THREE.BoxGeometry(1.18, .72, .18),
                pbr(index % 2 ? 0x333b46 : 0x202630, { roughness: .22, metalness: .9, clearcoat: .52 })
            );
            plate.position.set(side * (2.55 + index * .18), 2.5 - index * .83, 2.65 - index * .16);
            plate.rotation.set(0, side * -.18, side * (.05 + index * .018));
            robot.add(plate);
        }
        const actuator = new THREE.Mesh(
            new THREE.CylinderGeometry(.22, .28, 4.1, 16),
            pbr(0x151a21, { roughness: .16, metalness: .96, clearcoat: .64 })
        );
        actuator.position.set(side * 4.35, -.4, .2);
        actuator.rotation.z = side * -.08;
        robot.add(actuator);
    });
    world.add(robot);
    context.animations.push((elapsed, delta) => {
        cranialPortal.rotation.z += delta * .12;
        robot.rotation.y = Math.sin(elapsed * .18) * .018;
    });

    const brain = new THREE.Mesh(
        new THREE.IcosahedronGeometry(2.75, quality === QUALITY_PROFILES.low ? 2 : 4),
        pbr(0xdde8ff, { roughness: .22, metalness: .04, opacity: .24, emissive: accent, emissiveIntensity: 1.5, wireframe: true, depthWrite: false })
    );
    brain.position.set(0, 1.15, -71.5);
    world.add(brain);
    context.animations.push((elapsed, delta) => {
        brain.rotation.x += delta * .035;
        brain.rotation.y += delta * .08;
        brain.scale.setScalar(.96 + Math.sin(elapsed * 1.4) * .035);
    });

    // Neural nodes and insulated signal bundles form the brain interior.
    const neuralPositions = [];
    const neuralCount = Math.round(84 * quality.particles);
    for (let index = 0; index < neuralCount; index += 1) {
        const z = -76 - random() * 43;
        const angle = random() * Math.PI * 2;
        const radius = 3.1 + random() * 4.1;
        const position = new THREE.Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius * .64 + .2, z);
        neuralPositions.push(position);
        const node = new THREE.Mesh(new THREE.SphereGeometry(.07 + random() * .12, 10, 8), pbr(index % 5 ? accent : 0x8f77ff, {
            roughness: .15, metalness: .12, emissive: index % 5 ? accent : 0x8f77ff, emissiveIntensity: 2.2, opacity: .72, depthWrite: false,
        }));
        node.position.copy(position);
        node.userData.phase = random() * Math.PI * 2;
        world.add(node);
        context.animations.push(elapsed => {
            const pulse = .72 + Math.sin(elapsed * 2.1 + node.userData.phase) * .28;
            node.scale.setScalar(pulse);
        });
    }
    const neuralSegments = [];
    neuralPositions.forEach((position, index) => {
        const next = neuralPositions[(index + 5 + index % 7) % neuralPositions.length];
        neuralSegments.push(position.x, position.y, position.z, next.x, next.y, next.z);
    });
    const neuralGeometry = new THREE.BufferGeometry();
    neuralGeometry.setAttribute('position', new THREE.Float32BufferAttribute(neuralSegments, 3));
    world.add(new THREE.LineSegments(neuralGeometry, lineMaterial(accent, .16)));
    for (let index = 0; index < (quality === QUALITY_PROFILES.low ? 6 : 12); index += 1) {
        const angle = index / 12 * Math.PI * 2;
        addTube(context, [
            [Math.cos(angle) * 7, Math.sin(angle) * 4, -74],
            [Math.cos(angle + .5) * 5.2, Math.sin(angle + .5) * 3.2, -90],
            [Math.cos(angle + 1) * 4.2, Math.sin(angle + 1) * 2.6, -112],
        ], .035 + index % 3 * .012, index % 4 ? accent : 0x8f77ff, {
            roughness: .24, metalness: .35, opacity: .34, emissive: index % 4 ? accent : 0x8f77ff, emissiveIntensity: 1.3, depthWrite: false,
        });
    }

    // Circuit canyon.
    const circuitMaterial = pbr(0x131922, { roughness: .3, metalness: .9, clearcoat: .45, opacity: .9 });
    for (let index = 0; index < 17; index += 1) {
        const z = -116 - index * 3.35;
        [-1, 1].forEach(side => {
            const panel = new THREE.Mesh(new THREE.BoxGeometry(2.6 + random() * 1.5, 5 + random() * 2.5, .24), circuitMaterial.clone());
            panel.position.set(side * (5.3 + random() * 1.1), (random() - .5) * 2, z);
            panel.rotation.y = side * -.07;
            world.add(panel);
            addPanel(context, [panel.position.x - side * 1.05, panel.position.y, z + .16], [.045, 3.8, .03], index % 4 ? accent : 0x8f77ff, {
                roughness: .16, metalness: .34, opacity: .75, emissiveIntensity: 2.8, depthWrite: false,
            });
        });
        addPanel(context, [(index % 3 - 1) * 1.5, -4.15, z], [.05, .03, 2.7], accent, {
            roughness: .15, metalness: .3, opacity: .7, emissiveIntensity: 2.4, depthWrite: false,
        });

        // Ceiling buses and surface-mounted chips close the canyon into a
        // navigable circuit-board tunnel.
        addPanel(context, [(index % 2 ? -1 : 1) * 1.9, 4.15, z], [.055, .03, 2.75], index % 4 ? accent : 0x8f77ff, {
            roughness: .12, metalness: .25, opacity: .76, emissiveIntensity: 2.6, depthWrite: false,
        });
        if (index % 2 === 0) {
            [-1, 1].forEach(side => {
                const chip = addPanel(context, [side * 3.9, (index % 4 - 1.5) * .68, z - .22], [1.35, .78, .36], 0x070a0f, {
                    roughness: .18, metalness: .78, opacity: .98, emissive: accent, emissiveIntensity: .05,
                });
                chip.rotation.y = side * -.08;
                for (let pin = -2; pin <= 2; pin += 1) {
                    addPanel(context, [side * (3.17 + Math.abs(pin) * .02), chip.position.y + pin * .13, z], [.2, .025, .025], 0xd5e4df, {
                        roughness: .22, metalness: .92, opacity: .78, emissiveIntensity: .08,
                    });
                }
            });
        }
    }

    addPortalSequence(context, { startZ: -126, endZ: -191, count: 13, radius: 4.4, value: accent, alternate: 0x8f77ff, shape: 'frame' });

    // Nine archive gates resolve the voyage into the project universe.
    for (let index = 0; index < 9; index += 1) {
        const angle = index / 9 * Math.PI * 2;
        const card = addPanel(context, [Math.cos(angle) * 5.8, Math.sin(angle) * 3.25, -199 - Math.abs(Math.sin(angle)) * 1.5], [1.45, 2.15, .08], index % 3 ? accent : 0x8f77ff, {
            opacity: .28, emissiveIntensity: 1.15, depthWrite: false,
        });
        card.rotation.y = -angle * .15;
    }
    addRing(context, [0, 0, -204], 3.5, accent, { opacity: .78, thickness: .09, spin: .15, emissiveIntensity: 3 });
}

function buildRoad(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0x3f5361, ground: 0x060604, ambient: .72, key: 0xffefd0, keyIntensity: 1.3, rimIntensity: 20, fill: 0x61d8ff, fillIntensity: 9 });
    const windshield = addFirstPersonFrame(context, { color: 0x050607, opacity: .88, accent, accentOpacity: .24, bottomHeight: .36, pillarAngle: -.16 });
    const wiperMaterial = new THREE.MeshBasicMaterial({ color: 0x090b0d, transparent: true, opacity: .9, depthTest: false, depthWrite: false });
    [-1, 1].forEach(side => {
        const pivot = new THREE.Group();
        pivot.position.set(side * .45, -1.29, -2.18);
        const blade = new THREE.Mesh(new THREE.BoxGeometry(1.58, .035, .035), wiperMaterial);
        blade.position.x = side * .72;
        blade.renderOrder = 1002;
        pivot.add(blade);
        context.camera.add(pivot);
        context.animations.push(elapsed => {
            pivot.rotation.z = side * (.22 + Math.sin(elapsed * 1.62 + side) * .42);
        });
    });
    const headlightTarget = new THREE.Object3D();
    headlightTarget.position.set(0, -.28, -18);
    context.camera.add(headlightTarget);
    [-1, 1].forEach(side => {
        const headlight = new THREE.SpotLight(0xfff0c4, quality === QUALITY_PROFILES.low ? 5 : 13, 48, Math.PI / 8, .72, 1.3);
        headlight.position.set(side * .55, -.52, -.2);
        headlight.target = headlightTarget;
        context.camera.add(headlight);
    });
    context.animations.push(elapsed => {
        windshield.position.y = Math.sin(elapsed * 6.4) * .0015;
    });
    addGridFloor(context, 170, 14, -1.72, -58, accent, {
        name: 'road', floorColor: 0x11110d, roughness: .94, gridOpacity: .035,
    });

    // Broken lane paint and wet road reflectors establish the driver's eye-line.
    for (let z = 10; z > -143; z -= 7) {
        [-1.8, 1.8].forEach(x => {
            const marker = addPanel(context, [x, -1.68, z], [.09, .025, 3.1], 0xfff4cf, {
                roughness: .24, metalness: .08, opacity: .72, emissiveIntensity: .65, depthWrite: false,
            });
            marker.receiveShadow = quality.shadows;
        });
    }
    [-6.4, 6.4].forEach(x => {
        addTube(context, [[x, -1.1, 10], [x, -1.1, -65], [x, -1.1, -142]], .055, 0x8c8a75, {
            roughness: .3, metalness: .8, opacity: .72,
        });
    });

    const signDepths = [-12, -27, -45, -68, -88, -111];
    const signTypes = ['speed', 'warning', 'direction', 'construction'];
    signDepths.forEach((z, index) => {
        const side = index % 2 ? -1 : 1;
        const x = side * (4.2 + random() * 1.15);
        const pole = new THREE.Mesh(new THREE.CylinderGeometry(.045, .055, 3.2, 12), pbr(0x9a9a90, { roughness: .36, metalness: .86 }));
        pole.position.set(x, -.15, z);
        world.add(pole);
        const plate = new THREE.Mesh(
            index % 3 === 0
                ? new THREE.CylinderGeometry(.72, .72, .09, 8)
                : new THREE.BoxGeometry(1.25, index % 3 === 1 ? 1.25 : .78, .09),
            pbr(index % 3 === 2 ? 0x2959af : 0xf4efe0, { roughness: .34, metalness: .18, clearcoat: .5, emissive: accent, emissiveIntensity: .08 })
        );
        plate.position.set(x, 1.55, z);
        if (index % 3 === 0) plate.rotation.x = Math.PI / 2;
        if (index % 3 === 1) plate.rotation.z = Math.PI / 4;
        world.add(plate);
        const decal = new THREE.Mesh(
            new THREE.PlaneGeometry(1.35, 1.35),
            new THREE.MeshBasicMaterial({
                map: roadSignTexture(signTypes[index % signTypes.length]),
                transparent: true,
                alphaTest: .04,
                toneMapped: false,
                side: THREE.DoubleSide,
            })
        );
        decal.position.set(x, 1.55, z + .075);
        if (index % 3 === 2) decal.scale.y = .72;
        world.add(decal);
        const detection = addFrame(context, [x, 1.55, z + .12], [1.75, 1.75, .05], index % 2 ? 0x61d8ff : accent, { opacity: .72 });
        detection.userData.phase = index * .7;
        context.animations.push(elapsed => {
            const pulse = .96 + Math.sin(elapsed * 2.2 + detection.userData.phase) * .045;
            detection.scale.setScalar(pulse);
            detection.material.opacity = .42 + Math.sin(elapsed * 2.2 + detection.userData.phase) * .18;
        });
    });

    // Rain is geometry, not a screen overlay, so near drops carry true parallax.
    const rainCount = Math.round(420 * quality.particles);
    const rainPositions = new Float32Array(rainCount * 6);
    for (let index = 0; index < rainCount; index += 1) {
        const offset = index * 6;
        const x = (random() - .5) * 18;
        const y = random() * 11 - 2;
        const z = 14 - random() * 158;
        const length = .22 + random() * .72;
        rainPositions[offset] = x;
        rainPositions[offset + 1] = y;
        rainPositions[offset + 2] = z;
        rainPositions[offset + 3] = x - .025;
        rainPositions[offset + 4] = y - length;
        rainPositions[offset + 5] = z + length * .28;
    }
    const rainGeometry = new THREE.BufferGeometry();
    rainGeometry.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
    const rain = new THREE.LineSegments(rainGeometry, lineMaterial(0xdff4ff, .31));
    world.add(rain);
    context.animations.push((elapsed, delta) => {
        const positions = rain.geometry.attributes.position.array;
        for (let index = 0; index < rainCount; index += 1) {
            const offset = index * 6;
            const fall = delta * (7 + (index % 5));
            for (let point = 0; point < 2; point += 1) {
                positions[offset + point * 3 + 1] -= fall;
                positions[offset + point * 3 + 2] += delta * 2.6;
            }
            if (positions[offset + 1] < -2 || positions[offset + 2] > 16) {
                const x = (random() - .5) * 18;
                const y = 9 + random() * 2;
                const z = -142 - random() * 12;
                const length = .22 + random() * .72;
                positions[offset] = x;
                positions[offset + 1] = y;
                positions[offset + 2] = z;
                positions[offset + 3] = x - .025;
                positions[offset + 4] = y - length;
                positions[offset + 5] = z + length * .28;
            }
        }
        rain.geometry.attributes.position.needsUpdate = true;
    });

    for (let index = 0; index < 8; index += 1) {
        addRing(context, [0, .1, -114 - index * 4], 4.1 - index * .08, index % 3 ? accent : 0x61d8ff, {
            opacity: .2 + index * .055, thickness: .025 + index * .006, spin: index % 2 ? -.025 : .025,
        });
    }
}

function buildFootball(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0xcdfbe2, ground: 0x020805, ambient: .82, keyIntensity: 2, rimIntensity: 24, fill: 0xffd86e, fillIntensity: 17 });
    addPointField(context, { count: 420, spread: 30, startZ: 12, depth: 170, value: accent, size: .055, opacity: .26 });
    addVolumetricField(context, { count: 14, startZ: 10, depth: 162, spreadX: 42, spreadY: 18, scale: 15, opacity: .045, palette: [accent, color(0xffd86e)] });
    addCameraStreaks(context, { count: 44, opacity: .07, value: accent });

    // Player tunnel and role-specific lockers.
    addGridFloor(context, 75, 11, -1.7, -21, accent, { floorColor: 0x101712, roughness: .7, gridOpacity: .07 });
    for (let index = 0; index < 11; index += 1) {
        const z = 8 - index * 5.8;
        const frame = addFrame(context, [0, .6, z], [10.4, 5.6, .12], index % 4 === 0 ? 0xffd86e : accent, { opacity: .22 + index * .025 });
        frame.scale.x = 1 - index * .008;
        [-1, 1].forEach(side => {
            const locker = addPanel(context, [side * 4.35, .25, z - 1.7], [1.35, 3.6, .25], side > 0 ? 0x183323 : 0x15251c, {
                roughness: .32, metalness: .76, opacity: .92, emissive: accent, emissiveIntensity: .08,
            });
            locker.rotation.y = side * -.08;
            const roleCard = addFrame(context, [side * 4.18, .45, z - 1.54], [.82, 1.12, .04], index % 3 ? accent : 0xffd86e, { opacity: .58 });
            roleCard.rotation.y = side * -.08;
        });
    }

    // Stadium opens after the tunnel.
    addGridFloor(context, 112, 58, -1.82, -106, 0xd8ffe0, { floorColor: 0x0d5228, roughness: .92, gridOpacity: .055 });
    addPanel(context, [0, -1.76, -105], [.1, .025, 94], 0xeaffed, { opacity: .5, emissiveIntensity: .3, depthWrite: false });
    [-22, 22].forEach(x => addPanel(context, [x, -1.76, -105], [.07, .025, 94], 0xeaffed, { opacity: .38, emissiveIntensity: .25, depthWrite: false }));
    [-64, -146].forEach(z => addFrame(context, [0, .3, z], [18, 6.5, .08], 0xeaffed, { opacity: .28 }));

    // Floodlights and stands create a believable scale without a second texture/context.
    [-1, 1].forEach(side => {
        for (let index = 0; index < 4; index += 1) {
            const z = -69 - index * 24;
            addPanel(context, [side * 25, 7.5, z], [5.4, .6, .45], 0xf7fff5, {
                roughness: .12, metalness: .2, opacity: .86, emissive: 0xf7fff5, emissiveIntensity: 3.4,
            });
            addPanel(context, [side * 28, 1, z], [5.5, 6, 12], 0x07160d, {
                roughness: .8, metalness: .04, opacity: .76,
            });
        }
    });

    const nodes = [];
    for (let index = 0; index < 18; index += 1) {
        const x = (random() - .5) * 34;
        const z = -72 - random() * 68;
        const node = new THREE.Mesh(new THREE.SphereGeometry(.11, 12, 8), pbr(index % 5 ? accent : 0xffd86e, {
            roughness: .14, metalness: .24, emissive: index % 5 ? accent : 0xffd86e, emissiveIntensity: 2.7,
        }));
        node.position.set(x, -1.38, z);
        world.add(node);
        nodes.push(node.position.clone());
        node.userData.phase = index * .41;
        context.animations.push(elapsed => node.scale.setScalar(.72 + Math.sin(elapsed * 2 + node.userData.phase) * .28));
    }
    const links = [];
    nodes.forEach((node, index) => {
        const next = nodes[(index + 5) % nodes.length];
        links.push(node.x, node.y, node.z, next.x, next.y, next.z);
    });
    const networkGeometry = new THREE.BufferGeometry();
    networkGeometry.setAttribute('position', new THREE.Float32BufferAttribute(links, 3));
    world.add(new THREE.LineSegments(networkGeometry, lineMaterial(accent, .34)));

    addRing(context, [0, 1.5, -154], 4.4, accent, { opacity: .75, thickness: .08, spin: .1, emissiveIntensity: 2.8 });
}

function buildSatellite(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0xb8eaff, ground: 0x02070e, ambient: .66, key: 0xffffff, keyIntensity: 3.1, rimIntensity: 27, fill: 0xff72c0, fillIntensity: 15 });
    addPointField(context, { count: 1900, spread: 90, startZ: 28, depth: 190, value: 0xdff7ff, size: .058, opacity: .7 });
    addVolumetricField(context, { count: 17, startZ: 18, depth: 188, spreadX: 74, spreadY: 32, scale: 24, opacity: .052, palette: [accent, color(0x2d69ff), color(0xff72c0)] });
    addCameraStreaks(context, { count: 92, opacity: .14, value: 0xdff7ff });

    const satellite = new THREE.Group();
    satellite.position.set(-5, 1, -4);
    const body = new THREE.Mesh(new THREE.BoxGeometry(2.4, 1.6, 2.8), pbr(0xb8c4cc, { roughness: .24, metalness: .9, clearcoat: .42 }));
    satellite.add(body);
    [-1, 1].forEach(side => {
        const panel = new THREE.Mesh(new THREE.BoxGeometry(4.6, 1.9, .08), pbr(0x174b76, { roughness: .27, metalness: .52, clearcoat: .8, emissive: accent, emissiveIntensity: .12 }));
        panel.position.x = side * 3.5;
        satellite.add(panel);
        const grid = new THREE.LineSegments(new THREE.EdgesGeometry(panel.geometry), lineMaterial(accent, .5));
        grid.position.copy(panel.position);
        satellite.add(grid);
    });
    const dish = new THREE.Mesh(new THREE.SphereGeometry(1.1, 28, 16, 0, Math.PI * 2, 0, Math.PI / 2), pbr(0xd9e3e8, { roughness: .32, metalness: .8, side: THREE.DoubleSide }));
    dish.position.set(0, 1.65, 0);
    satellite.add(dish);
    world.add(satellite);
    context.animations.push((elapsed, delta) => {
        satellite.rotation.y += delta * .025;
        satellite.rotation.z = Math.sin(elapsed * .13) * .04;
    });

    // Volumetric-looking cloud banks built from translucent physical lobes.
    const cloudMaterial = pbr(0xe9f8ff, { roughness: 1, metalness: 0, opacity: .075, emissive: 0xbdefff, emissiveIntensity: .12, depthWrite: false });
    for (let index = 0; index < Math.round(42 * quality.particles); index += 1) {
        const cloud = new THREE.Mesh(new THREE.SphereGeometry(1.2 + random() * 2.8, 16, 10), cloudMaterial.clone());
        cloud.scale.set(1.8 + random() * 2.1, .45 + random() * .5, 1.1 + random());
        cloud.position.set((random() - .5) * 28, -1 - random() * 8, -23 - random() * 55);
        world.add(cloud);
        cloud.userData.drift = .03 + random() * .05;
        context.animations.push((elapsed, delta) => {
            cloud.position.x += delta * cloud.userData.drift;
            if (cloud.position.x > 16) cloud.position.x = -16;
        });
    }

    const earthSurface = proceduralSurface(context, 0x082d43, 0x075a50, 0x61d8ff, 'earth-surface');
    earthSurface.repeat.set(1.5, 1);
    const earth = new THREE.Mesh(
        new THREE.SphereGeometry(38, Math.round(58 * quality.segments), Math.round(36 * quality.segments)),
        new THREE.MeshStandardMaterial({
            color: 0xaed6e4,
            map: earthSurface,
            bumpMap: earthSurface,
            bumpScale: .32,
            roughness: .74,
            metalness: .015,
            envMapIntensity: .62,
        })
    );
    earth.position.set(0, -42, -100);
    world.add(earth);
    const earthAtmosphere = new THREE.Mesh(
        new THREE.SphereGeometry(38.5, Math.round(48 * quality.segments), Math.round(30 * quality.segments)),
        glow(accent, .08)
    );
    earthAtmosphere.material.side = THREE.BackSide;
    earthAtmosphere.position.copy(earth.position);
    world.add(earthAtmosphere);
    context.animations.push((elapsed, delta) => earth.rotation.y += delta * .005);

    // Bitemporal image planes and detected change volumes.
    [-95, -119].forEach((z, index) => {
        const tile = new THREE.Mesh(
            new THREE.PlaneGeometry(24, 16, 22, 15),
            pbr(index ? 0x224c45 : 0x244054, { roughness: .74, metalness: .08, opacity: .58, wireframe: true, depthWrite: false, emissive: index ? 0xff72c0 : accent, emissiveIntensity: .14 })
        );
        tile.position.set(index ? 2 : -2, -7.2, z);
        tile.rotation.x = -Math.PI / 2.25;
        tile.rotation.z = index ? .08 : -.08;
        world.add(tile);
    });
    for (let index = 0; index < 13; index += 1) {
        const x = (random() - .5) * 18;
        const z = -105 - random() * 38;
        const change = addFrame(context, [x, -5.6 + random() * 2.1, z], [.7 + random() * 1.5, .8 + random() * 2.4, .7 + random()], index % 3 ? 0xff72c0 : accent, { opacity: .55 });
        change.userData.phase = index * .45;
        context.animations.push(elapsed => {
            change.material.opacity = .28 + Math.sin(elapsed * 1.7 + change.userData.phase) * .18;
        });
    }
    addRing(context, [0, -2.1, -157], 4.5, accent, { opacity: .68, thickness: .07, spin: .08 });
}

function buildAging(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0xffd9f3, ground: 0x09040d, ambient: .75, key: 0xffe9f9, keyIntensity: 2, rimIntensity: 26, fill: 0x8f77ff, fillIntensity: 17 });
    addFirstPersonFrame(context, { color: 0x130a15, opacity: .34, accent, accentOpacity: .3, bottomHeight: .08, pillarAngle: -.2, scale: 1.08 });
    addVolumetricField(context, { count: 12, startZ: 8, depth: 136, spreadX: 30, spreadY: 18, scale: 14, opacity: .045, palette: [accent, color(0x8f77ff)] });
    addPointField(context, { count: 760, spread: 27, startZ: 16, depth: 150, value: accent, size: .045, opacity: .42 });
    addPortalSequence(context, { startZ: 5, endZ: -116, count: 18, radius: 3.75, value: accent, alternate: 0x8f77ff });

    // Identity stays continuous while facial/age stations change around it.
    const identityCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(2.7, .9, 12),
        new THREE.Vector3(-2.4, -.7, -25),
        new THREE.Vector3(2.35, .65, -58),
        new THREE.Vector3(-2.15, -.4, -91),
        new THREE.Vector3(1.8, .3, -128),
    ], false, 'catmullrom', .4);
    const thread = addTube(context, identityCurve, .024, 0xffffff, {
        roughness: .12, metalness: .05, opacity: .52, emissive: accent, emissiveIntensity: 2.35, depthWrite: false,
    });
    context.animations.push(elapsed => {
        thread.material.emissiveIntensity = 2.15 + Math.sin(elapsed * 1.8) * .55;
    });

    const stations = [-20, -47, -75, -103];
    stations.forEach((z, index) => {
        const side = index % 2 ? -1 : 1;
        const face = new THREE.Mesh(
            new THREE.SphereGeometry(1.55, Math.round(32 * quality.segments), Math.round(23 * quality.segments)),
            pbr(index < 2 ? 0xf3dbe9 : 0xd9bfce, {
                roughness: .36 + index * .06, metalness: .06, opacity: .32, emissive: accent, emissiveIntensity: .28, wireframe: true, depthWrite: false,
            })
        );
        face.scale.set(.7, 1.08, .62);
        face.position.set(side * 4.7, .25, z);
        face.rotation.y = -side * .5;
        world.add(face);
        const halo = addRing(context, [side * 4.7, .25, z], 2.35, index % 2 ? 0x8f77ff : accent, {
            opacity: .4, thickness: .025, rotation: [0, 0, index * .25], spin: side * .04,
        });
        halo.scale.x = .78;
        context.animations.push((elapsed, delta) => {
            face.rotation.y += delta * side * .018;
            face.position.y = .25 + Math.sin(elapsed * .6 + index) * .08;
        });
    });

    for (let index = 0; index < 7; index += 1) {
        const z = -109 - index * 3.2;
        const frame = addFrame(context, [0, 0, z], [7.2 - index * .12, 5.2 - index * .08, .06], index % 2 ? accent : 0x8f77ff, { opacity: .2 + index * .065 });
        frame.rotation.z = index * .12;
    }
    addRing(context, [0, .1, -126], 3.2, accent, { opacity: .76, thickness: .085, spin: .12, emissiveIntensity: 3 });
}

function buildRobotics(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0xc9ffe0, ground: 0x020805, ambient: .55, key: 0xb7ffc1, keyIntensity: 1.25, rimIntensity: 24, fill: 0x61d8ff, fillIntensity: 10 });
    addFirstPersonFrame(context, { color: 0x020805, opacity: .82, accent, accentOpacity: .52, bottomHeight: .23, pillarAngle: -.08 });
    addCameraStreaks(context, { count: 48, opacity: .085, value: accent });
    addGridFloor(context, 175, 24, -1.6, -65, accent, { floorColor: 0x08150d, roughness: .72, metalness: .12, gridOpacity: .22 });

    // Warehouse shell and obstacles appear from the robot sensor's own viewpoint.
    for (let index = 0; index < 18; index += 1) {
        const z = 8 - index * 8.5;
        [-1, 1].forEach(side => {
            addPanel(context, [side * 9.6, 2.7, z], [.55, 8.5, .55], 0x17251c, {
                roughness: .5, metalness: .76, opacity: .94, castShadow: true,
            });
            addTube(context, [[side * 9.6, 6.8, z], [0, 8.1, z], [-side * 9.6, 6.8, z]], .08, 0x294332, {
                roughness: .4, metalness: .78, opacity: .84,
            });
        });
    }

    const obstacleDepths = [-20, -37, -57, -79, -101, -123];
    obstacleDepths.forEach((z, index) => {
        const side = index % 2 ? -1 : 1;
        const x = side * (3.4 + random() * 2.4);
        const size = [1.4 + random() * 1.3, 1.3 + random() * 2.1, 1.5 + random() * 1.7];
        const obstacle = addPanel(context, [x, -1.6 + size[1] / 2, z], size, 0x15251b, {
            roughness: .66, metalness: .35, opacity: .96, emissive: accent, emissiveIntensity: .04, castShadow: true,
        });
        obstacle.rotation.y = (random() - .5) * .4;
        const scanBox = addFrame(context, [x, obstacle.position.y, z], [size[0] + .3, size[1] + .3, size[2] + .3], index % 3 ? accent : 0x61d8ff, { opacity: .5 });
        scanBox.rotation.y = obstacle.rotation.y;
        scanBox.userData.phase = index * .6;
        context.animations.push(elapsed => {
            scanBox.material.opacity = .24 + Math.sin(elapsed * 2.4 + scanBox.userData.phase) * .2;
        });
    });

    const route = new THREE.CatmullRomCurve3([
        new THREE.Vector3(0, -1.48, 10),
        new THREE.Vector3(-1.4, -1.48, -12),
        new THREE.Vector3(2, -1.48, -39),
        new THREE.Vector3(2.7, -1.48, -62),
        new THREE.Vector3(-2, -1.48, -88),
        new THREE.Vector3(1, -1.48, -119),
        new THREE.Vector3(0, -1.48, -148),
    ], false, 'catmullrom', .42);
    const routeMesh = addTube(context, route, .055, accent, {
        roughness: .14, metalness: .18, opacity: .8, emissive: accent, emissiveIntensity: 2.5, depthWrite: false,
    });
    context.animations.push(elapsed => {
        routeMesh.material.emissiveIntensity = 1.9 + Math.sin(elapsed * 3) * .55;
    });

    for (let z = -12; z > -139; z -= 14) {
        const lidar = addRing(context, [0, -1.35, z], 4.8, z % 3 ? accent : 0x61d8ff, {
            opacity: .2, thickness: .018, rotation: [Math.PI / 2, 0, 0], spin: .055,
        });
        lidar.scale.x = 1.25;
    }
    addPointField(context, { count: 1100, spread: 24, startZ: 12, depth: 165, value: accent, size: .035, opacity: .34 });
    addPortalSequence(context, { startZ: -126, endZ: -151, count: 7, radius: 3.7, value: accent, alternate: 0x61d8ff, shape: 'frame' });
}

function buildVoice(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0xe0d7ff, ground: 0x05030a, ambient: .68, key: 0xf4efff, keyIntensity: 1.6, rimIntensity: 27, fill: 0x61d8ff, fillIntensity: 16 });
    addPointField(context, { count: 820, spread: 30, startZ: 15, depth: 170, value: accent, size: .045, opacity: .38 });
    addVolumetricField(context, { count: 16, startZ: 9, depth: 154, spreadX: 32, spreadY: 22, scale: 16, opacity: .055, palette: [accent, color(0x61d8ff)] });
    addCameraStreaks(context, { count: 68, opacity: .11, value: accent });

    // Microphone grille: the viewer enters the signal at source.
    for (let index = 0; index < 9; index += 1) {
        const ring = addRing(context, [0, 0, 6 - index * 1.25], 3.8 - index * .18, index % 3 ? accent : 0x61d8ff, {
            opacity: .2 + index * .05, thickness: .025 + index * .005, spin: index % 2 ? -.05 : .05,
        });
        ring.scale.y = .82;
    }
    for (let x = -3; x <= 3; x += .6) {
        addTube(context, [[x, -2.8, -3], [x, 2.8, -3]], .018, 0xcfc5f5, {
            roughness: .2, metalness: .6, opacity: .26, emissive: accent, emissiveIntensity: .6, depthWrite: false,
        });
    }

    // Telephone cable wraps around the camera path while the centre remains clear.
    const cableCount = quality === QUALITY_PROFILES.low ? 4 : 6;
    for (let index = 0; index < cableCount; index += 1) {
        const phase = index / cableCount * Math.PI * 2;
        const points = [];
        for (let sample = 0; sample < 9; sample += 1) {
            const amount = sample / 8;
            const angle = phase + amount * Math.PI * 2.4;
            points.push([Math.cos(angle) * (4.4 + index % 2), Math.sin(angle) * (2.6 + index % 3 * .2), -12 - amount * 74]);
        }
        addTube(context, points, .022 + index % 3 * .007, index % 3 ? accent : 0x61d8ff, {
            roughness: .2, metalness: .4, opacity: .22, emissive: index % 3 ? accent : 0x61d8ff, emissiveIntensity: 1.05, depthWrite: false,
        });
    }

    // Frequency waves narrow as filtering removes noise.
    for (let row = -4; row <= 4; row += 1) {
        const points = [];
        for (let index = 0; index < Math.round(140 * quality.segments); index += 1) {
            const amount = index / Math.max(1, Math.round(140 * quality.segments) - 1);
            const z = -28 - amount * 85;
            const envelope = lerp(1.2, .34, amount);
            points.push(new THREE.Vector3(
                Math.sin(index * .27 + row) * envelope * 2.2 + row * .3,
                row * .33 + Math.cos(index * .17 + row) * envelope * .42,
                z
            ));
        }
        const wave = new THREE.Line(new THREE.BufferGeometry().setFromPoints(points), lineMaterial(row % 3 ? accent : 0x61d8ff, .26 + (4 - Math.abs(row)) * .035));
        world.add(wave);
        wave.userData.phase = row;
        context.animations.push(elapsed => {
            wave.position.y = Math.sin(elapsed * 1.1 + wave.userData.phase) * .06;
        });
    }

    for (let band = 0; band < 22; band += 1) {
        const angle = band / 22 * Math.PI * 2;
        const height = .8 + random() * 3.2;
        const bar = addPanel(context, [Math.cos(angle) * 4.5, Math.sin(angle) * 2.7, -118], [.09, height, .09], band % 4 ? accent : 0x61d8ff, {
            opacity: .55, emissiveIntensity: 2.1, depthWrite: false,
        });
        bar.rotation.z = -angle;
        bar.userData.phase = band * .34;
        context.animations.push(elapsed => {
            bar.scale.y = .65 + Math.sin(elapsed * 2.2 + bar.userData.phase) * .35;
        });
    }
    addPortalSequence(context, { startZ: -121, endZ: -150, count: 9, radius: 3.6, value: accent, alternate: 0x61d8ff });
}

function buildMedical(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0xffffff, ground: 0xb4d6cb, ambient: 1.35, key: 0xffffff, keyIntensity: 2.6, rimIntensity: 15, fill: 0x087462, fillIntensity: 9 });
    addFirstPersonFrame(context, { color: 0xe8f2ee, opacity: .18, accent: 0x087462, accentOpacity: .28, bottomHeight: .08, pillarAngle: -.22, scale: 1.1 });

    const paper = pbr(0xf8fffc, { roughness: .74, metalness: 0, clearcoat: .08, opacity: .72, emissive: 0xffffff, emissiveIntensity: .06, depthWrite: false });
    // Raw records arrive with deliberately inconsistent position and rotation.
    for (let index = 0; index < Math.round(34 * quality.particles); index += 1) {
        const z = 9 - index * 2.2 - random() * 8;
        const side = index % 2 ? -1 : 1;
        const card = new THREE.Mesh(new THREE.BoxGeometry(1.7 + random() * .8, 2.2 + random() * 1.1, .035), paper.clone());
        card.position.set(side * (2.8 + random() * 3.2), (random() - .5) * 5, z);
        card.rotation.set((random() - .5) * .24, (random() - .5) * .55, (random() - .5) * .38);
        world.add(card);
        for (let line = 0; line < 4; line += 1) {
            const mark = new THREE.Mesh(new THREE.BoxGeometry(.75 + random() * .5, .025, .012), glow(index % 5 ? 0x087462 : accent, .32));
            mark.position.set(0, .55 - line * .32, .04);
            card.add(mark);
        }
        card.userData.phase = index * .17;
        card.userData.baseY = card.position.y;
        context.animations.push(elapsed => {
            card.position.y = card.userData.baseY + Math.sin(elapsed * .5 + card.userData.phase) * .045;
        });
    }

    // Extraction tunnel.
    for (let index = 0; index < 9; index += 1) {
        const z = -48 - index * 4.2;
        const frame = addFrame(context, [0, 0, z], [8.6 - index * .16, 5.8 - index * .1, .06], index % 3 ? 0x087462 : accent, { opacity: .24 + index * .04 });
        frame.rotation.z = index % 2 ? -.025 : .025;
    }

    const structuredNodes = [];
    for (let row = -2; row <= 2; row += 1) {
        for (let column = -2; column <= 2; column += 1) {
            const z = -84 - (row + 2) * 7.4;
            const x = column * 1.65;
            const node = addPanel(context, [x, row * .1, z], [1.28, .72, .045], row === 0 ? accent : 0x087462, {
                roughness: .34, metalness: .24, opacity: .38, emissiveIntensity: .65, depthWrite: false,
            });
            structuredNodes.push(node.position.clone());
        }
    }
    const links = [];
    structuredNodes.forEach((node, index) => {
        if (index + 1 < structuredNodes.length) {
            const next = structuredNodes[index + 1];
            links.push(node.x, node.y, node.z, next.x, next.y, next.z);
        }
    });
    const structureGeometry = new THREE.BufferGeometry();
    structureGeometry.setAttribute('position', new THREE.Float32BufferAttribute(links, 3));
    world.add(new THREE.LineSegments(structureGeometry, lineMaterial(0x087462, .25)));

    // Human-review room is a calm, stable end-state.
    addGridFloor(context, 32, 16, -2.7, -122, 0x087462, { floorColor: 0xdcece6, roughness: .72, opacity: .38, gridOpacity: .16 });
    addFrame(context, [0, 0, -128], [9.2, 6.3, .08], accent, { opacity: .7 });
    addPanel(context, [0, .25, -129], [7.6, 4.6, .08], 0xf8fffc, {
        roughness: .5, metalness: .04, opacity: .18, emissive: accent, emissiveIntensity: .34, depthWrite: false,
    });
    addRing(context, [0, .1, -132], 3.1, accent, { opacity: .62, thickness: .065, spin: .055 });
}

function buildAccess(context) {
    const { world, accent, quality } = context;
    addLightRig(context, { sky: 0xffe7dc, ground: 0x090503, ambient: .72, key: 0xffede6, keyIntensity: 1.8, rimIntensity: 24, fill: 0xffc064, fillIntensity: 13 });
    addFirstPersonFrame(context, { color: 0x0a0605, opacity: .58, accent, accentOpacity: .42, bottomHeight: .11, pillarAngle: -.18 });
    addGridFloor(context, 155, 18, -1.75, -58, accent, { floorColor: 0x17100d, roughness: .62, metalness: .18, gridOpacity: .08 });

    for (let index = 0; index < 12; index += 1) {
        const z = 6 - index * 10.2;
        const gate = addFrame(context, [0, .35, z], [10 - index * .12, 6.4 - index * .08, .13], index % 3 ? accent : 0xffc064, { opacity: .22 + index * .035 });
        gate.scale.x = 1 + index * .006;
        [-1, 1].forEach(side => {
            addPanel(context, [side * 4.65, .2, z], [.7, 4.9, 1.6], 0x2a1a15, {
                roughness: .32, metalness: .82, opacity: .9, emissive: accent, emissiveIntensity: .06,
            });
        });
    }

    // Facial scan is spatial and reviewable, not an autonomous avatar in front of the camera.
    const face = new THREE.Mesh(
        new THREE.SphereGeometry(1.65, Math.round(35 * quality.segments), Math.round(25 * quality.segments)),
        pbr(0xffd5c8, { roughness: .34, metalness: .05, opacity: .22, emissive: accent, emissiveIntensity: .42, wireframe: true, depthWrite: false })
    );
    face.scale.set(.7, 1.08, .64);
    face.position.set(3.6, .25, -42);
    face.rotation.y = -.45;
    world.add(face);
    for (let index = 0; index < 8; index += 1) {
        const scanner = addFrame(context, [3.6, .25, -42 + 1.2 - index * .35], [3.1 - index * .13, 4.4 - index * .18, .04], index % 2 ? accent : 0xffc064, { opacity: .18 + index * .055 });
        scanner.rotation.z = index * .035;
    }
    const scanLine = addPanel(context, [3.6, 1.9, -40.7], [2.5, .025, .025], accent, { opacity: .8, emissiveIntensity: 3.2, depthWrite: false });
    context.animations.push(elapsed => {
        scanLine.position.y = .25 + Math.sin(elapsed * 1.2) * 1.75;
        face.rotation.y = -.45 + Math.sin(elapsed * .35) * .025;
    });

    // Authorization layers and a physical gate.
    for (let index = 0; index < 5; index += 1) {
        addPanel(context, [index % 2 ? -4.5 : 4.5, .25, -64 - index * 8.3], [2.4, 1.4, .08], index < 4 ? accent : 0xffc064, {
            opacity: .3 + index * .06, emissiveIntensity: .75, depthWrite: false,
        });
    }
    const barrier = addPanel(context, [0, .15, -103], [8.5, .18, .18], 0xffebe2, {
        roughness: .25, metalness: .72, opacity: .9, emissive: accent, emissiveIntensity: .18,
    });
    barrier.position.x = -3.8;
    barrier.geometry.translate(4.25, 0, 0);
    context.animations.push((elapsed, delta, progress) => {
        const opening = smoothstep(clamp((progress - .64) / .17));
        barrier.rotation.z = opening * Math.PI * .42;
    });
    addPortalSequence(context, { startZ: -105, endZ: -132, count: 7, radius: 3.9, value: accent, alternate: 0xffc064, shape: 'frame' });
}

function buildAnesthesia(context) {
    const { world, accent, random, quality } = context;
    addLightRig(context, { sky: 0xe5fffa, ground: 0x02100e, ambient: .96, key: 0xf7fffd, keyIntensity: 2.2, rimIntensity: 24, fill: 0x61d8ff, fillIntensity: 11 });
    addPointField(context, { count: 420, spread: 26, startZ: 14, depth: 170, value: accent, size: .04, opacity: .22 });
    addFirstPersonFrame(context, { color: 0x03100e, opacity: .52, accent, accentOpacity: .38, bottomHeight: .12, pillarAngle: -.21, scale: 1.08 });
    addVolumetricField(context, { count: 10, startZ: 6, depth: 158, spreadX: 28, spreadY: 15, scale: 13, opacity: .035, palette: [accent, color(0x61d8ff)] });

    // Pre-op briefing panels.
    for (let index = 0; index < 6; index += 1) {
        const side = index % 2 ? -1 : 1;
        const z = 5 - index * 5.3;
        const panel = addPanel(context, [side * 4.3, .35 + (index % 3 - 1) * 1.25, z], [2.5, 1.35, .08], index % 3 ? accent : 0x61d8ff, {
            roughness: .25, metalness: .3, opacity: .26, emissiveIntensity: .72, depthWrite: false,
        });
        panel.rotation.y = side * -.17;
        addFrame(context, [panel.position.x, panel.position.y, z + .05], [2.65, 1.5, .035], index % 3 ? accent : 0x61d8ff, { opacity: .34 });
    }

    // Airway and ventilation circuit remain beside the camera's clear path.
    const airwayCurve = new THREE.CatmullRomCurve3([
        new THREE.Vector3(-4.8, -1.8, -18),
        new THREE.Vector3(-3.5, .8, -33),
        new THREE.Vector3(-5, 1.7, -47),
        new THREE.Vector3(-3.7, -.5, -63),
        new THREE.Vector3(-4.8, .2, -78),
    ], false, 'catmullrom', .45);
    addTube(context, airwayCurve, .2, 0xd9ffff, {
        roughness: .08, metalness: .02, opacity: .12, emissive: accent, emissiveIntensity: .38, depthWrite: false, radialSegments: 12,
    });
    const airflow = addTube(context, airwayCurve, .055, accent, {
        roughness: .1, metalness: .04, opacity: .74, emissive: accent, emissiveIntensity: 2.5, depthWrite: false,
    });
    context.animations.push(elapsed => {
        airflow.material.emissiveIntensity = 1.8 + Math.sin(elapsed * 2.4) * .7;
    });
    for (let index = 0; index < 10; index += 1) {
        const z = -25 - index * 5.5;
        const breath = addRing(context, [-4.2 + Math.sin(index) * .7, .2 + Math.cos(index) * .7, z], .45 + index * .035, accent, {
            opacity: .3, thickness: .018, rotation: [0, index * .12, index * .18], spin: .06,
        });
        breath.userData.phase = index * .4;
        context.animations.push(elapsed => breath.scale.setScalar(.82 + Math.sin(elapsed * 1.6 + breath.userData.phase) * .18));
    }

    // OR cockpit: light domes, monitors and a continuous vital trace.
    addGridFloor(context, 74, 20, -2.25, -101, accent, { floorColor: 0x08201c, roughness: .54, metalness: .16, gridOpacity: .08 });
    [-1, 1].forEach(side => {
        const lamp = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 1.5, .55, 38, 1, true), pbr(0xe8fffa, {
            roughness: .2, metalness: .76, opacity: .78, emissive: 0xe8fffa, emissiveIntensity: .65, side: THREE.DoubleSide,
        }));
        lamp.position.set(side * 3.2, 5.2, -87);
        lamp.rotation.x = Math.PI;
        world.add(lamp);
        const lampLight = new THREE.SpotLight(0xe8fffa, quality.shadows ? 26 : 14, 24, Math.PI / 5, .55, 1.5);
        lampLight.position.copy(lamp.position);
        lampLight.target.position.set(side * 1.2, -1, -96);
        world.add(lampLight, lampLight.target);
    });
    for (let index = 0; index < 6; index += 1) {
        const side = index % 2 ? -1 : 1;
        addPanel(context, [side * 5.1, .4 + (index % 3 - 1) * 1.6, -83 - index * 5.4], [2.6, 1.25, .09], 0x0c302b, {
            roughness: .2, metalness: .52, opacity: .88, emissive: index % 3 ? accent : 0x61d8ff, emissiveIntensity: .28,
        });
    }
    const vitalPoints = [];
    const vitalSamples = Math.round(220 * quality.segments);
    for (let index = 0; index < vitalSamples; index += 1) {
        const amount = index / Math.max(1, vitalSamples - 1);
        const beat = index % 38;
        const spike = beat === 17 ? 1.8 : beat === 18 ? -1.1 : beat === 19 ? .65 : Math.sin(index * .32) * .08;
        vitalPoints.push(new THREE.Vector3((amount - .5) * 11, spike + 1.6, -109 - amount * 13));
    }
    const vital = new THREE.Line(new THREE.BufferGeometry().setFromPoints(vitalPoints), lineMaterial(accent, .72));
    world.add(vital);
    context.animations.push(elapsed => {
        vital.material.opacity = .52 + Math.sin(elapsed * 2.6) * .18;
    });

    // Recovery handover is visually calm and explicitly human-led.
    for (let index = 0; index < 6; index += 1) {
        addFrame(context, [0, .3, -125 - index * 5], [8.4 - index * .2, 5.5 - index * .12, .06], index % 2 ? accent : 0x61d8ff, { opacity: .24 + index * .07 });
    }
    addRing(context, [0, .3, -153], 3.55, accent, { opacity: .74, thickness: .08, spin: .065, emissiveIntensity: 2.6 });
}

const SCENE_BUILDERS = Object.freeze({
    home: buildHome,
    road: buildRoad,
    football: buildFootball,
    satellite: buildSatellite,
    aging: buildAging,
    robotics: buildRobotics,
    voice: buildVoice,
    medical: buildMedical,
    access: buildAccess,
    anesthesia: buildAnesthesia,
});

class CinematicAssetManager {
    constructor(renderer) {
        this.renderer = renderer;
        this.gltfLoader = new GLTFLoader();
        this.rgbeLoader = new RGBELoader();
        this.textureLoader = new THREE.TextureLoader();
        this.pmrem = new THREE.PMREMGenerator(renderer);
        this.pmrem.compileEquirectangularShader();
        this.textures = new Set();
        this.targets = new Set();
    }

    async model(url) {
        const gltf = await this.gltfLoader.loadAsync(url);
        return gltf.scene;
    }

    async environment(url) {
        const background = await this.rgbeLoader.loadAsync(url);
        background.mapping = THREE.EquirectangularReflectionMapping;
        const target = this.pmrem.fromEquirectangular(background);
        this.textures.add(background);
        this.targets.add(target);
        return { background, environment: target.texture };
    }

    async texture(url, options = {}) {
        const texture = await this.textureLoader.loadAsync(url);
        if (options.color !== false) texture.colorSpace = THREE.SRGBColorSpace;
        if (options.repeat) {
            texture.wrapS = THREE.RepeatWrapping;
            texture.wrapT = THREE.RepeatWrapping;
            texture.repeat.set(options.repeat[0], options.repeat[1]);
        }
        texture.anisotropy = Math.min(options.anisotropy ?? 8, this.renderer.capabilities.getMaxAnisotropy?.() || 1);
        this.textures.add(texture);
        return texture;
    }

    dispose() {
        this.textures.forEach(texture => texture.dispose());
        this.targets.forEach(target => target.dispose());
        this.textures.clear();
        this.targets.clear();
        this.pmrem.dispose();
    }
}

function createPostPipeline(renderer, scene, camera, qualityName) {
    if (qualityName === 'low') return null;
    try {
        const composer = new EffectComposer(renderer);
        composer.addPass(new RenderPass(scene, camera));
        const bloom = new UnrealBloomPass(
            new THREE.Vector2(1, 1),
            qualityName === 'high' ? .32 : .2,
            .42,
            .78
        );
        composer.addPass(bloom);
        composer.addPass(new OutputPass());
        return composer;
    } catch {
        return null;
    }
}

function createRenderer(canvas, profile, exposure) {
    let renderer;
    try {
        renderer = new THREE.WebGLRenderer({
            canvas,
            alpha: true,
            antialias: profile !== QUALITY_PROFILES.low,
            depth: true,
            stencil: false,
            premultipliedAlpha: true,
            preserveDrawingBuffer: false,
            powerPreference: profile === QUALITY_PROFILES.low ? 'default' : 'high-performance',
        });
    } catch {
        return null;
    }
    renderer.setClearColor(0x000000, 0);
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, profile.pixelRatio));
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    // Small/mobile panels suppress shadow detail more aggressively. Keep the
    // cinematic grade while lifting the rendered worlds into a readable range.
    renderer.toneMappingExposure = exposure * (coarsePointer || window.innerWidth < 760 ? 1.28 : 1.16);
    renderer.shadowMap.enabled = profile.shadows;
    if (profile.shadows) renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    return renderer;
}

function disposeScene(scene) {
    const geometries = new Set();
    const materials = new Set();
    const textures = new Set();
    scene.traverse(object => {
        if (object.geometry) geometries.add(object.geometry);
        const objectMaterials = Array.isArray(object.material) ? object.material : [object.material];
        objectMaterials.filter(Boolean).forEach(material => {
            materials.add(material);
            Object.values(material).forEach(value => {
                if (value?.isTexture) textures.add(value);
            });
        });
    });
    textures.forEach(texture => texture.dispose());
    materials.forEach(material => material.dispose());
    geometries.forEach(geometry => geometry.dispose());
    scene.clear();
}

function journeySectionFor(canvas) {
    if (canvas.dataset.threeScene === 'journey') return canvas.closest('[data-exxa-journey]') || canvas.parentElement;
    return canvas.closest('[data-case-journey]') || canvas.closest('header') || canvas.parentElement;
}

function activateStaticFallback(canvas, reason) {
    const section = journeySectionFor(canvas);
    canvas.hidden = true;
    canvas.dataset.journeyFallback = reason;
    section?.classList.add('is-static-journey');
    if (section) {
        section.style.setProperty('--journey-progress', '0');
        section.style.setProperty('--case-progress', '0');
        if (canvas.dataset.threeScene === 'journey') {
            section.style.height = '100svh';
            section.style.minHeight = '680px';
        } else if (section.matches('[data-case-journey]')) {
            section.style.height = 'auto';
            section.style.minHeight = '100svh';
        }
    }
    root.classList.add('journey-static');
    if (reason === 'webgl') root.classList.add('webgl-failed');
    if (reason === 'save-data') root.classList.add('is-lite');
}

class FirstPersonJourney {
    constructor(canvas, selectedManifest) {
        this.canvas = canvas;
        this.manifest = selectedManifest;
        this.section = journeySectionFor(canvas);
        this.viewport = canvas.parentElement;
        this.scope = canvas.closest('.immersive-case') || this.section;
        this.qualityName = selectQuality();
        this.quality = QUALITY_PROFILES[this.qualityName];
        this.accent = color(canvas.dataset.threeAccent || selectedManifest.accent);
        this.random = seededRandom(selectedManifest.slug);
        this.animations = [];
        this.cleanups = [];
        this.progress = 0;
        this.targetProgress = 0;
        this.pointer = new THREE.Vector2();
        this.pointerTarget = new THREE.Vector2();
        this.active = true;
        this.paused = false;
        this.pageVisible = !doc.hidden;
        this.destroyed = false;
        this.rafId = 0;
        this.lastFrameTime = 0;
        this.lastPaintTime = 0;
        this.lastChapter = -1;
        this.lastUiChapter = -2;
        this.lastBackdrop = -1;
        this.lastEventProgress = -1;
        this.desiredPosition = new THREE.Vector3();
        this.desiredLook = new THREE.Vector3();
        this.desiredQuaternion = new THREE.Quaternion();
        this.rollQuaternion = new THREE.Quaternion();
        this.lookMatrix = new THREE.Matrix4();
        this.up = new THREE.Vector3(0, 1, 0);
        this.forwardAxis = new THREE.Vector3(0, 0, -1);

        if (!this.section || !this.viewport) throw new Error('journey-host-missing');
        this.renderer = createRenderer(canvas, this.quality, selectedManifest.exposure);
        if (!this.renderer) throw new Error('webgl-unavailable');
        this.assets = new CinematicAssetManager(this.renderer);

        this.scene = new THREE.Scene();
        this.scene.fog = new THREE.FogExp2(color(selectedManifest.fog), selectedManifest.fogDensity);
        this.camera = new THREE.PerspectiveCamera(selectedManifest.fov, 1, .06, 260);
        this.camera.rotation.order = 'YXZ';
        this.scene.add(this.camera);
        this.world = new THREE.Group();
        this.world.name = 'first-person-world:' + selectedManifest.slug;
        this.scene.add(this.world);
        this.path = new THREE.CatmullRomCurve3(selectedManifest.path.map(vec), false, 'catmullrom', .4);
        this.lookPath = new THREE.CatmullRomCurve3(selectedManifest.look.map(vec), false, 'catmullrom', .4);

        const builder = SCENE_BUILDERS[selectedManifest.builder] || buildHome;
        this.builderContext = {
            scene: this.scene,
            world: this.world,
            camera: this.camera,
            renderer: this.renderer,
            manifest: selectedManifest,
            accent: this.accent,
            random: this.random,
            quality: this.quality,
            qualityName: this.qualityName,
            animations: this.animations,
        };
        builder(this.builderContext);
        this.composer = createPostPipeline(this.renderer, this.scene, this.camera, this.qualityName);

        this.backdrops = Array.from(this.section.querySelectorAll('[data-journey-backdrop]'));
        this.steps = Array.from(this.section.querySelectorAll('[data-journey-step]'));
        this.intro = this.section.querySelector('[data-journey-intro]');
        this.progressBars = Array.from(this.section.querySelectorAll('[data-journey-progress]'));
        this.progressLabels = Array.from(this.section.querySelectorAll('[data-journey-index]'));
        this.pauseButtons = Array.from(this.section.querySelectorAll('[data-journey-toggle]'));
        this.skipLinks = Array.from(this.section.querySelectorAll(
            '[data-journey-skip], .journey__controls a[href^="#"], .case-journey__controls a[href^="#"]'
        ));

        this.bindResize();
        this.bindControls();
        this.bindLifecycle();

        this.targetProgress = this.measureProgress();
        this.progress = this.targetProgress;
        this.updateCamera(1 / this.quality.fps, true);
        this.updateDom(true);
        this.paint();
        this.canvas.dataset.journeyReady = 'true';
        this.section.dataset.journeyAssets = 'loading';
        this.section.dataset.journeyQuality = this.qualityName;
        root.dataset.webglQuality = this.qualityName;
        root.classList.add('journey-running', 'first-person-active');
        this.dispatch('exxa:journeyready', {
            slug: this.manifest.slug,
            quality: this.qualityName,
            firstPerson: true,
        });
        this.hydrateCinematicAssets();
        this.requestFrame();
    }

    async hydrateCinematicAssets() {
        let hydrated = false;
        try {
            if (this.manifest.slug === 'home') {
                hydrated = await this.hydrateHomeAssets();
            } else if (this.manifest.slug === 'traffic-sign-recognition') {
                hydrated = await this.hydrateRoadAssets();
            } else {
                hydrated = await this.hydrateCaseBackdrop();
            }
        } catch {
            hydrated = false;
        }
        if (this.destroyed) return;
        const state = hydrated ? 'ready' : 'fallback';
        this.section.dataset.journeyAssets = state;
        this.canvas.dataset.journeyAssets = state;
        this.dispatch('exxa:journeyassets', { slug: this.manifest.slug, state });
        if (this.paused) this.renderOnce();
        else this.requestFrame();
    }

    async hydrateHomeAssets() {
        const [modelResult, environmentResult, backgroundResult] = await Promise.allSettled([
            this.assets.model(CINEMATIC_ASSETS.robotHead),
            this.assets.environment(CINEMATIC_ASSETS.roadEnvironment),
            this.assets.texture(
                this.qualityName === 'low' ? CINEMATIC_ASSETS.spaceBackgroundMobile : CINEMATIC_ASSETS.spaceBackground,
                { anisotropy: 4 }
            ),
        ]);
        let hydrated = false;
        if (backgroundResult.status === 'fulfilled') {
            backgroundResult.value.mapping = THREE.EquirectangularReflectionMapping;
            this.scene.background = backgroundResult.value;
            this.scene.backgroundIntensity = .58;
            hydrated = true;
        }
        if (environmentResult.status === 'fulfilled') {
            this.scene.environment = environmentResult.value.environment;
            this.scene.environmentIntensity = .82;
            hydrated = true;
        }
        if (modelResult.status === 'fulfilled' && !this.destroyed) {
            const model = modelResult.value;
            model.name = 'cinematic-robot-head';
            const bounds = new THREE.Box3().setFromObject(model);
            const size = bounds.getSize(new THREE.Vector3());
            const center = bounds.getCenter(new THREE.Vector3());
            const scale = 9.8 / Math.max(.001, size.y);
            model.scale.setScalar(scale);
            model.position.set(-center.x * scale, .45 - center.y * scale, -67 - center.z * scale);
            model.traverse(object => {
                if (!object.isMesh) return;
                object.castShadow = this.quality.shadows;
                object.receiveShadow = this.quality.shadows;
                const materials = Array.isArray(object.material) ? object.material : [object.material];
                materials.filter(Boolean).forEach(material => {
                    material.envMapIntensity = 1.35;
                    material.needsUpdate = true;
                });
            });
            this.world.add(model);
            const proceduralRobot = this.world.getObjectByName('procedural-robot');
            if (proceduralRobot) proceduralRobot.visible = false;
            this.animations.push((elapsed, delta, progress) => {
                model.rotation.y = Math.sin(elapsed * .18) * .018 + Math.max(0, progress - .28) * .035;
                model.position.y = .45 - center.y * scale + Math.sin(elapsed * .34) * .025;
            });
            hydrated = true;
        }
        return hydrated;
    }

    async hydrateRoadAssets() {
        const [environmentResult, albedoResult, normalResult, roughnessResult, aoResult] = await Promise.allSettled([
            this.assets.environment(CINEMATIC_ASSETS.roadEnvironment),
            this.assets.texture(CINEMATIC_ASSETS.asphalt.albedo, { repeat: [2.6, 30] }),
            this.assets.texture(CINEMATIC_ASSETS.asphalt.normal, { repeat: [2.6, 30], color: false }),
            this.assets.texture(CINEMATIC_ASSETS.asphalt.roughness, { repeat: [2.6, 30], color: false }),
            this.assets.texture(CINEMATIC_ASSETS.asphalt.ao, { repeat: [2.6, 30], color: false }),
        ]);
        let hydrated = false;
        if (environmentResult.status === 'fulfilled') {
            this.scene.background = environmentResult.value.background;
            this.scene.environment = environmentResult.value.environment;
            this.scene.backgroundIntensity = .62;
            this.scene.environmentIntensity = .88;
            hydrated = true;
        }
        const road = this.world.getObjectByName('road-surface');
        if (road && albedoResult.status === 'fulfilled') {
            const material = new THREE.MeshStandardMaterial({
                color: 0xc9c9c5,
                map: albedoResult.value,
                normalMap: normalResult.status === 'fulfilled' ? normalResult.value : null,
                roughnessMap: roughnessResult.status === 'fulfilled' ? roughnessResult.value : null,
                aoMap: aoResult.status === 'fulfilled' ? aoResult.value : null,
                normalScale: new THREE.Vector2(.72, .72),
                roughness: .92,
                metalness: .035,
                envMapIntensity: .72,
            });
            road.material?.dispose();
            road.material = material;
            const uv = road.geometry.getAttribute('uv');
            if (uv && !road.geometry.getAttribute('uv1')) road.geometry.setAttribute('uv1', uv);
            hydrated = true;
        }
        const roadGrid = this.world.getObjectByName('road-grid');
        if (roadGrid) roadGrid.visible = false;
        return hydrated;
    }

    async hydrateCaseBackdrop() {
        const backgroundUrl = CINEMATIC_ASSETS.caseBackgrounds[this.manifest.slug];
        if (!backgroundUrl) return false;
        const [backgroundResult, environmentResult] = await Promise.allSettled([
            this.assets.texture(backgroundUrl, { anisotropy: 4 }),
            this.assets.environment(CINEMATIC_ASSETS.roadEnvironment),
        ]);
        let hydrated = false;
        if (backgroundResult.status === 'fulfilled') {
            this.scene.background = backgroundResult.value;
            this.scene.backgroundIntensity = this.manifest.slug === 'medical-record-ai' ? .82 : .58;
            hydrated = true;
        }
        if (environmentResult.status === 'fulfilled') {
            this.scene.environment = environmentResult.value.environment;
            this.scene.environmentIntensity = .66;
            hydrated = true;
        }
        return hydrated;
    }

    paint() {
        if (this.composer) this.composer.render();
        else this.renderer.render(this.scene, this.camera);
    }

    bindResize() {
        const resize = () => {
            if (this.destroyed) return;
            const rect = this.viewport.getBoundingClientRect();
            const width = Math.max(1, Math.round(rect.width));
            const height = Math.max(1, Math.round(rect.height));
            this.renderer.setSize(width, height, false);
            this.composer?.setSize(width, height);
            this.camera.aspect = width / height;
            this.camera.fov = this.manifest.fov + (width < 720 ? 5 : 0);
            this.camera.updateProjectionMatrix();
            if (this.paused) this.renderOnce();
        };
        resize();
        if ('ResizeObserver' in window) {
            this.resizeObserver = new ResizeObserver(resize);
            this.resizeObserver.observe(this.viewport);
        } else {
            window.addEventListener('resize', resize, { passive: true });
            this.cleanups.push(() => window.removeEventListener('resize', resize));
        }
    }

    bindControls() {
        this.onScroll = () => {
            this.targetProgress = this.measureProgress();
            if (!this.paused) this.requestFrame();
        };
        window.addEventListener('scroll', this.onScroll, { passive: true });
        this.cleanups.push(() => window.removeEventListener('scroll', this.onScroll));

        this.onPointerMove = event => {
            if (coarsePointer) return;
            const rect = this.viewport.getBoundingClientRect();
            this.pointerTarget.set(
                clamp(((event.clientX - rect.left) / Math.max(1, rect.width) - .5) * 2, -1, 1),
                clamp(((event.clientY - rect.top) / Math.max(1, rect.height) - .5) * 2, -1, 1)
            );
        };
        this.onPointerLeave = () => this.pointerTarget.set(0, 0);
        this.viewport.addEventListener('pointermove', this.onPointerMove, { passive: true });
        this.viewport.addEventListener('pointerleave', this.onPointerLeave, { passive: true });
        this.cleanups.push(() => {
            this.viewport.removeEventListener('pointermove', this.onPointerMove);
            this.viewport.removeEventListener('pointerleave', this.onPointerLeave);
        });

        this.pauseButtons.forEach(button => {
            if (!button.dataset.enginePauseLabel) {
                button.dataset.enginePauseLabel = button.dataset.pauseLabel || button.querySelector('span')?.textContent?.trim() || 'Pause';
            }
            const handler = () => this.setPaused(!this.paused);
            button.addEventListener('click', handler);
            this.cleanups.push(() => button.removeEventListener('click', handler));
        });

        this.skipLinks.forEach(link => {
            const handler = () => this.dispatch('exxa:journeyskip', { slug: this.manifest.slug });
            link.addEventListener('click', handler);
            this.cleanups.push(() => link.removeEventListener('click', handler));
        });
    }

    bindLifecycle() {
        this.onVisibilityChange = () => {
            this.pageVisible = !doc.hidden;
            if (this.pageVisible && this.active && !this.paused) {
                this.lastFrameTime = performance.now();
                this.requestFrame();
            }
        };
        doc.addEventListener('visibilitychange', this.onVisibilityChange);
        this.cleanups.push(() => doc.removeEventListener('visibilitychange', this.onVisibilityChange));

        if ('IntersectionObserver' in window) {
            this.intersectionObserver = new IntersectionObserver(entries => {
                this.active = entries[0]?.isIntersecting ?? true;
                if (this.active && this.pageVisible && !this.paused) {
                    this.lastFrameTime = performance.now();
                    this.requestFrame();
                }
            }, { threshold: 0, rootMargin: '160px' });
            this.intersectionObserver.observe(this.section);
        }

        this.onContextLost = event => {
            event.preventDefault();
            if (this.destroyed) return;
            activateStaticFallback(this.canvas, 'webgl');
            this.destroy(false);
        };
        this.canvas.addEventListener('webglcontextlost', this.onContextLost, false);
        this.cleanups.push(() => this.canvas.removeEventListener('webglcontextlost', this.onContextLost, false));

        this.onPageHide = () => this.destroy(true);
        window.addEventListener('pagehide', this.onPageHide, { once: true });
        this.cleanups.push(() => window.removeEventListener('pagehide', this.onPageHide));
    }

    measureProgress() {
        const rect = this.section.getBoundingClientRect();
        const travel = this.section.offsetHeight - window.innerHeight;
        if (travel > window.innerHeight * .35) return clamp(-rect.top / Math.max(1, travel));

        // Legacy one-screen case headers still get a useful path until the tall wrapper is present.
        const absoluteTop = rect.top + window.scrollY;
        const documentRoom = Math.max(window.innerHeight, doc.documentElement.scrollHeight - absoluteTop - window.innerHeight);
        const fallbackTravel = Math.min(documentRoom, window.innerHeight * 3.2);
        return clamp((window.scrollY - absoluteTop) / Math.max(1, fallbackTravel));
    }

    chapterAt(progress) {
        let index = 0;
        this.manifest.chapters.forEach((chapter, chapterIndex) => {
            if (progress >= chapter.at) index = chapterIndex;
        });
        return index;
    }

    uiChapterAt(progress) {
        if (!this.steps.length || progress < (this.manifest.uiThresholds[0] ?? .08)) return -1;
        let index = 0;
        this.manifest.uiThresholds.slice(0, this.steps.length).forEach((threshold, thresholdIndex) => {
            if (progress >= threshold) index = thresholdIndex;
        });
        return clamp(index, 0, this.steps.length - 1);
    }

    updateDom(force = false) {
        const value = clamp(this.progress);
        this.section.style.setProperty('--journey-progress', value.toFixed(4));
        this.section.style.setProperty('--case-progress', value.toFixed(4));
        this.viewport.style.setProperty('--journey-progress', value.toFixed(4));
        this.progressBars.forEach(bar => {
            bar.style.transform = 'scaleX(' + value.toFixed(4) + ')';
        });

        const chapterIndex = this.chapterAt(value);
        if (force || chapterIndex !== this.lastChapter) {
            const chapter = this.manifest.chapters[chapterIndex];
            this.section.dataset.journeyChapter = chapter?.id || String(chapterIndex);
            this.lastChapter = chapterIndex;
            this.dispatch('exxa:journeychapter', {
                slug: this.manifest.slug,
                chapter: chapter?.id,
                index: chapterIndex,
            });
        }

        const uiChapter = this.uiChapterAt(value);
        if (force || uiChapter !== this.lastUiChapter) {
            this.steps.forEach((step, index) => {
                const selected = index === uiChapter;
                step.classList.toggle('is-active', selected);
                step.setAttribute('aria-hidden', String(!selected));
            });
            if (this.intro) this.intro.setAttribute('aria-hidden', String(uiChapter >= 0));
            const visibleIndex = Math.max(0, uiChapter);
            const total = Math.max(1, this.steps.length || this.manifest.chapters.length);
            this.progressLabels.forEach(label => {
                label.textContent = String(visibleIndex + 1).padStart(2, '0') + ' / ' + String(total).padStart(2, '0');
            });
            this.lastUiChapter = uiChapter;
        }

        if (this.backdrops.length) {
            const backdropIndex = value < .31 ? 0 : value < .64 ? Math.min(1, this.backdrops.length - 1) : this.backdrops.length - 1;
            if (force || backdropIndex !== this.lastBackdrop) {
                this.backdrops.forEach((backdrop, index) => backdrop.classList.toggle('is-active', index === backdropIndex));
                this.lastBackdrop = backdropIndex;
            }
        }

        if (force || Math.abs(value - this.lastEventProgress) >= .012) {
            this.lastEventProgress = value;
            this.dispatch('exxa:journeyprogress', {
                slug: this.manifest.slug,
                progress: value,
                chapter: this.manifest.chapters[chapterIndex]?.id,
                firstPerson: true,
            });
        }
    }

    updateCamera(delta, immediate = false) {
        const curveProgress = smoothstep(this.progress);
        this.path.getPointAt(curveProgress, this.desiredPosition);
        this.lookPath.getPointAt(curveProgress, this.desiredLook);

        this.pointer.lerp(this.pointerTarget, immediate ? 1 : dampFactor(3.8, delta));
        this.desiredLook.x += this.pointer.x * 1.05;
        this.desiredLook.y -= this.pointer.y * .72;

        // Tiny sensor-height cadence sells first-person travel without exposing an avatar.
        const velocity = Math.min(1, Math.abs(this.targetProgress - this.progress) * 35);
        this.desiredPosition.y += Math.sin(this.progress * Math.PI * 34) * .018 * velocity;
        this.lookMatrix.lookAt(this.desiredPosition, this.desiredLook, this.up);
        this.desiredQuaternion.setFromRotationMatrix(this.lookMatrix);
        const pathBank = Math.sin(this.progress * Math.PI * 7.5) * .012 * velocity;
        this.rollQuaternion.setFromAxisAngle(this.forwardAxis, -this.pointer.x * .018 + pathBank);
        this.desiredQuaternion.multiply(this.rollQuaternion);

        if (immediate) {
            this.camera.position.copy(this.desiredPosition);
            this.camera.quaternion.copy(this.desiredQuaternion);
        } else {
            this.camera.position.lerp(this.desiredPosition, dampFactor(9.5, delta));
            this.camera.quaternion.slerp(this.desiredQuaternion, dampFactor(8.5, delta));
        }
    }

    frame = time => {
        this.rafId = 0;
        if (this.destroyed || this.paused || !this.active || !this.pageVisible) return;
        const interval = 1000 / this.quality.fps;
        if (this.lastPaintTime && time - this.lastPaintTime < interval) {
            this.requestFrame();
            return;
        }

        const delta = this.lastFrameTime ? Math.min((time - this.lastFrameTime) / 1000, .05) : 1 / this.quality.fps;
        this.lastFrameTime = time;
        this.lastPaintTime = time;
        this.targetProgress = this.measureProgress();
        this.progress += (this.targetProgress - this.progress) * dampFactor(this.qualityName === 'low' ? 8.5 : 6.5, delta);
        if (Math.abs(this.targetProgress - this.progress) < .00005) this.progress = this.targetProgress;

        this.updateCamera(delta);
        const elapsed = time * .001;
        this.animations.forEach(animation => animation(elapsed, delta, this.progress));
        this.updateDom();
        this.paint();
        this.requestFrame();
    };

    requestFrame() {
        if (this.rafId || this.destroyed || this.paused || !this.active || !this.pageVisible) return;
        this.rafId = requestAnimationFrame(this.frame);
    }

    renderOnce() {
        if (this.destroyed) return;
        this.updateCamera(1 / this.quality.fps, true);
        this.updateDom(true);
        this.paint();
    }

    setPaused(paused) {
        if (this.destroyed || this.paused === paused) return;
        this.paused = paused;
        root.classList.toggle('motion-paused', paused);
        this.section.dataset.journeyState = paused ? 'paused' : 'playing';
        this.pauseButtons.forEach(button => {
            button.setAttribute('aria-pressed', String(paused));
            const label = button.querySelector('span');
            if (label) {
                label.textContent = paused
                    ? (button.dataset.resumeLabel || 'Resume')
                    : (button.dataset.pauseLabel || button.dataset.enginePauseLabel || 'Pause');
            }
        });
        if (paused) {
            if (this.rafId) cancelAnimationFrame(this.rafId);
            this.rafId = 0;
            this.renderOnce();
        } else {
            this.lastFrameTime = performance.now();
            this.targetProgress = this.measureProgress();
            this.requestFrame();
        }
        this.dispatch('exxa:journeypause', { slug: this.manifest.slug, paused });
    }

    dispatch(name, detail) {
        this.section.dispatchEvent(new CustomEvent(name, { bubbles: true, detail }));
    }

    destroy(releaseContext = true) {
        if (this.destroyed) return;
        this.destroyed = true;
        if (this.rafId) cancelAnimationFrame(this.rafId);
        this.rafId = 0;
        this.resizeObserver?.disconnect();
        this.intersectionObserver?.disconnect();
        this.cleanups.splice(0).forEach(cleanup => cleanup());
        disposeScene(this.scene);
        this.composer?.dispose();
        this.assets?.dispose();
        this.renderer.renderLists?.dispose();
        this.renderer.dispose();
        if (releaseContext) this.renderer.forceContextLoss?.();
        this.canvas.removeAttribute('data-journey-ready');
        this.canvas.removeAttribute('data-journey-assets');
        this.section.removeAttribute('data-journey-assets');
        root.classList.remove('journey-running', 'motion-paused', 'first-person-active');
        delete root.dataset.webglQuality;
        this.dispatch('exxa:journeydispose', { slug: this.manifest.slug });
    }
}

function bootstrapFirstPersonJourney() {
    const canvases = Array.from(doc.querySelectorAll('[data-three-scene="journey"], [data-three-scene="case"]'));
    if (!canvases.length) return;

    if (prefersReducedMotion || saveData) {
        const reason = prefersReducedMotion ? 'reduced-motion' : 'save-data';
        canvases.forEach(canvas => activateStaticFallback(canvas, reason));
        return;
    }

    // Enforce one WebGL context per page even if a future template accidentally emits two canvases.
    const primary = canvases.find(canvas => canvas.dataset.threeScene === 'journey') || canvases[0];
    canvases.filter(canvas => canvas !== primary).forEach(canvas => activateStaticFallback(canvas, 'duplicate-canvas'));

    let instance = null;
    try {
        instance = new FirstPersonJourney(primary, manifestFor(primary));
    } catch (error) {
        activateStaticFallback(primary, error?.message === 'webgl-unavailable' ? 'webgl' : 'engine');
    }

    window.EXXAFirstPersonJourney = Object.freeze({
        instance,
        manifests: Object.freeze({ home: HOME_MANIFEST, ...CASE_MANIFESTS }),
        quality: instance?.qualityName || 'static',
        firstPerson: true,
    });
}

bootstrapFirstPersonJourney();
