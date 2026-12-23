import * as THREE from 'three';

const COMMON_GLSL = /* glsl */ `
float hash21(vec2 p) {
  p = fract(p * vec2(123.34, 456.21));
  p += dot(p, p + 45.32);
  return fract(p.x * p.y);
}

float strataNoise(vec2 p) {
  vec2 i = floor(p);
  vec2 f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  float a = hash21(i);
  float b = hash21(i + vec2(1.0, 0.0));
  float c = hash21(i + vec2(0.0, 1.0));
  float d = hash21(i + vec2(1.0, 1.0));
  return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
}
`;

export function createStrataMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: {
      uActivityTex: { value: null },
      uFaultTex: { value: null },
      uParcelCount: { value: 1 },
      uEpochCount: { value: 1 },
      uMineralColors: { value: Array.from({ length: 16 }, () => new THREE.Color('#666b70')) },
      uLens: { value: 0 },
      uTimeProgress: { value: 1 },
      uTime: { value: 0 },
      uSliceX: { value: 5.5 },
      uSliceZ: { value: 5.5 },
      uHoveredParcel: { value: -1 },
      uDrilledParcel: { value: -1 },
      uDrillActive: { value: 0 },
      uDrillPos: { value: new THREE.Vector2(0, 0) },
      uDrillRadius: { value: 0.3 },
      uSelectedEpoch: { value: -1 },
      uMaxHeight: { value: 5.2 },
    },
    vertexShader: /* glsl */ `
      attribute float aParcelIndex;
      attribute float aMineralId;
      attribute float aBaseY;
      attribute float aPeakHeight;
      attribute float aChurn;
      attribute float aBusFactor;
      attribute float aFossil;

      uniform float uTimeProgress;
      uniform float uMaxHeight;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vParcelIndex;
      varying float vMineralId;
      varying float vNormEpoch;
      varying float vChurn;
      varying float vBusFactor;
      varying float vFossil;
      varying float vTopHeight;
      varying float vBirth;

      void main() {
        float activeTop = max(0.06, aPeakHeight * uTimeProgress);
        float relY = clamp(position.y / max(aPeakHeight, 0.001), 0.0, 1.0);
        vec3 pos = position;
        pos.y = relY * activeTop;

        // Subtle organic geological bedding undulation
        float wave = sin(pos.x * 0.42 + pos.z * 0.31) * 0.065 * relY;
        pos.y += wave;

        vec4 worldPos = modelMatrix * vec4(pos, 1.0);
        vWorldPos = worldPos.xyz;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vUv = uv;
        vParcelIndex = aParcelIndex;
        vMineralId = aMineralId;
        vNormEpoch = clamp(pos.y / max(uMaxHeight, 0.001), 0.0, 1.0);
        vChurn = aChurn;
        vBusFactor = aBusFactor;
        vFossil = aFossil;
        vTopHeight = activeTop;
        vBirth = aBaseY;

        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}

      uniform sampler2D uActivityTex;
      uniform sampler2D uFaultTex;
      uniform float uParcelCount;
      uniform float uEpochCount;
      uniform vec3 uMineralColors[16];
      uniform int uLens;
      uniform float uTimeProgress;
      uniform float uTime;
      uniform float uSliceX;
      uniform float uSliceZ;
      uniform float uHoveredParcel;
      uniform float uDrilledParcel;
      uniform float uDrillActive;
      uniform vec2 uDrillPos;
      uniform float uDrillRadius;
      uniform float uSelectedEpoch;

      varying vec3 vWorldPos;
      varying vec3 vNormal;
      varying vec2 vUv;
      varying float vParcelIndex;
      varying float vMineralId;
      varying float vNormEpoch;
      varying float vChurn;
      varying float vBusFactor;
      varying float vFossil;
      varying float vTopHeight;
      varying float vBirth;

      vec3 getMineralColor(float id) {
        int idx = int(clamp(floor(id + 0.5), 0.0, 15.0));
        vec3 col = vec3(0.45);
        for (int i = 0; i < 16; i++) {
          if (i == idx) col = uMineralColors[i];
        }
        return col;
      }

      void main() {
        // Cross-section clipping
        if (vWorldPos.x > uSliceX || vWorldPos.z > uSliceZ) discard;

        // Cylindrical bore-hole cutout when core is drilled
        float holeDist = length(vWorldPos.xz - uDrillPos);
        if (uDrillActive > 0.5 && holeDist < uDrillRadius) discard;

        // Sample epoch activity texture
        float u = (vParcelIndex + 0.5) / max(1.0, uParcelCount);
        float v = clamp(vNormEpoch, 0.0, 1.0);
        vec4 sampleData = texture2D(uActivityTex, vec2(u, v));
        float activity = sampleData.r;
        float faultScore = texture2D(uFaultTex, vec2(v, 0.5)).r;

        // Sedimentary banding & subtle rock grain
        float bandFreq = max(16.0, uEpochCount * 0.72);
        float grain = strataNoise(vec2(vWorldPos.x * 3.8 + vWorldPos.z * 2.9, vNormEpoch * 36.0));
        float strataBand = 0.5 + 0.5 * sin(vNormEpoch * bandFreq * 3.14159 + grain * 1.4);
        float seam = smoothstep(0.92, 1.0, abs(sin(vNormEpoch * bandFreq * 3.14159 * 0.5)));

        // Subtle darkening for rock below file's birth epoch (bedrock base)
        float isBedrock = step(vNormEpoch, vBirth * 0.65);

        vec3 baseColor = vec3(0.5);

        if (uLens == 0) {
          // Mineral / Language lens
          vec3 mineral = getMineralColor(vMineralId);
          vec3 darkBedrock = vec3(0.14, 0.16, 0.19);
          vec3 bandShade = mix(mineral * 0.62, mineral * 1.18, strataBand * 0.7 + activity * 0.3);
          bandShade = mix(bandShade, bandShade * 0.58, seam * 0.45);
          baseColor = mix(bandShade, mix(darkBedrock, mineral * 0.42, 0.35), isBedrock * 0.72);
        } else if (uLens == 1) {
          // Magma Churn lens
          vec3 basalt = vec3(0.11, 0.13, 0.16);
          float veinNoise = strataNoise(vec2(vWorldPos.x * 5.0 + vWorldPos.z * 4.0, vNormEpoch * 14.0 - uTime * 0.25));
          float heat = pow(vChurn, 1.35) * (0.45 + 0.55 * activity + 0.25 * veinNoise);
          float pulse = 0.92 + 0.08 * sin(uTime * 2.6 + vParcelIndex * 0.7 + vNormEpoch * 8.0);
          vec3 ember = vec3(0.85, 0.24, 0.08);
          vec3 molten = vec3(1.0, 0.78, 0.32);
          vec3 magma = mix(ember, molten, smoothstep(0.52, 0.92, heat * pulse));
          baseColor = mix(basalt * (0.85 + 0.3 * strataBand), magma, smoothstep(0.18, 0.85, heat));
          baseColor = mix(baseColor, basalt * 0.55, seam * 0.35 * (1.0 - heat));
        } else if (uLens == 2) {
          // Bus Factor lens
          vec3 safeCol = vec3(0.27, 0.56, 0.53);
          vec3 midCol = vec3(0.76, 0.64, 0.31);
          vec3 riskCol = vec3(0.78, 0.24, 0.18);
          vec3 tone = mix(safeCol, midCol, smoothstep(0.38, 0.68, vBusFactor));
          tone = mix(tone, riskCol, smoothstep(0.7, 0.94, vBusFactor));
          baseColor = mix(tone * 0.7, tone * 1.15, strataBand * 0.65 + activity * 0.35);
          baseColor = mix(baseColor, vec3(0.16, 0.17, 0.19), seam * 0.42);
        } else {
          // Fossil Age lens
          vec3 ancient = vec3(0.18, 0.19, 0.22);
          vec3 amber = vec3(0.72, 0.53, 0.24);
          vec3 fresh = vec3(0.84, 0.80, 0.71);
          vec3 tone = mix(fresh, mix(ancient, amber, 0.25 + 0.55 * seam), vFossil);
          baseColor = mix(tone * 0.72, tone * 1.12, strataBand * 0.6 + grain * 0.3);
        }

        // Tectonic fault fracture veins across major refactor epochs
        if (faultScore > 0.52) {
          float jitter = sin(vWorldPos.x * 9.0 + vWorldPos.z * 7.0) * 0.008;
          float faultEdge = smoothstep(0.52, 0.95, faultScore);
          float quartz = smoothstep(0.75, 0.98, abs(sin((vNormEpoch + jitter) * 80.0)));
          vec3 faultColor = mix(vec3(0.08, 0.07, 0.07), vec3(0.95, 0.72, 0.46), quartz * 0.65);
          baseColor = mix(baseColor, faultColor, faultEdge * 0.62);
        }

        // Bore-hole rim darkening
        if (uDrillActive > 0.5) {
          float rim = smoothstep(uDrillRadius + 0.14, uDrillRadius, holeDist);
          baseColor = mix(baseColor, baseColor * 0.38, rim * 0.8);
        }

        // Subtle slice edge crisp highlight
        float nearSliceX = smoothstep(0.08, 0.0, abs(vWorldPos.x - uSliceX));
        float nearSliceZ = smoothstep(0.08, 0.0, abs(vWorldPos.z - uSliceZ));
        float sliceEdge = max(nearSliceX, nearSliceZ);
        if (sliceEdge > 0.01 && (uSliceX < 5.0 || uSliceZ < 5.0)) {
          baseColor += vec3(0.14, 0.10, 0.06) * sliceEdge;
        }

        // Top surface contour styling
        vec3 n = normalize(gl_FrontFacing ? vNormal : -vNormal);
        float isTop = smoothstep(0.72, 0.92, abs(n.y));
        if (isTop > 0.5) {
          baseColor = mix(baseColor, baseColor * 1.12, 0.5);
          float parcelBorder = min(
            smoothstep(0.0, 0.04, min(vUv.x, 1.0 - vUv.x)),
            smoothstep(0.0, 0.04, min(vUv.y, 1.0 - vUv.y))
          );
          baseColor *= mix(0.78, 1.0, parcelBorder);
        }

        // Selected epoch ring from core inspector
        if (uSelectedEpoch >= 0.0) {
          float selNorm = (uSelectedEpoch + 0.5) / max(1.0, uEpochCount);
          float selBand = smoothstep(0.025, 0.0, abs(vNormEpoch - selNorm));
          baseColor = mix(baseColor, vec3(0.95, 0.72, 0.35), selBand * 0.72);
        }

        // Hover & drilled highlight
        float isHovered = 1.0 - step(0.4, abs(vParcelIndex - uHoveredParcel));
        float isDrilled = 1.0 - step(0.4, abs(vParcelIndex - uDrilledParcel));
        if (isHovered > 0.5) {
          baseColor = mix(baseColor, vec3(0.96, 0.68, 0.38), 0.28);
        }
        if (isDrilled > 0.5) {
          baseColor = mix(baseColor, vec3(0.98, 0.78, 0.45), 0.16);
        }

        // Lighting
        vec3 lightDir = normalize(vec3(0.55, 0.82, 0.48));
        vec3 fillDir = normalize(vec3(-0.6, 0.35, -0.5));
        float diff = max(dot(n, lightDir), 0.0);
        float fill = max(dot(n, fillDir), 0.0);
        float ambient = gl_FrontFacing ? 0.42 : 0.62; // brighten sliced interior
        vec3 lit = baseColor * (ambient + diff * 0.62 + fill * 0.2);

        // Subtle warm rim from key light
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rimLight = pow(1.0 - max(dot(n, viewDir), 0.0), 3.0);
        lit += vec3(0.24, 0.18, 0.13) * rimLight * 0.35;

        // Extra emissive glow in magma lens
        if (uLens == 1 && vChurn > 0.62) {
          lit += vec3(0.45, 0.14, 0.03) * (vChurn - 0.6) * (0.6 + 0.4 * activity);
        }

        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}

export function createCoreSampleMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    uniforms: {
      uActivityTex: { value: null },
      uFaultTex: { value: null },
      uParcelCount: { value: 1 },
      uEpochCount: { value: 1 },
      uParcelIndex: { value: 0 },
      uMineralColor: { value: new THREE.Color('#d97736') },
      uChurn: { value: 0.5 },
      uBusFactor: { value: 0.5 },
      uFossil: { value: 0.5 },
      uLens: { value: 0 },
      uSelectedEpoch: { value: -1 },
      uTime: { value: 0 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;
      void main() {
        vUv = uv;
        vNormal = normalize(mat3(modelMatrix) * normal);
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldPos = worldPos.xyz;
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      ${COMMON_GLSL}

      uniform sampler2D uActivityTex;
      uniform sampler2D uFaultTex;
      uniform float uParcelCount;
      uniform float uEpochCount;
      uniform float uParcelIndex;
      uniform vec3 uMineralColor;
      uniform float uChurn;
      uniform float uBusFactor;
      uniform float uFossil;
      uniform int uLens;
      uniform float uSelectedEpoch;
      uniform float uTime;

      varying vec2 vUv;
      varying vec3 vNormal;
      varying vec3 vWorldPos;

      void main() {
        float normY = clamp(vUv.y, 0.0, 1.0);
        float u = (uParcelIndex + 0.5) / max(1.0, uParcelCount);
        float activity = texture2D(uActivityTex, vec2(u, normY)).r;
        float faultScore = texture2D(uFaultTex, vec2(normY, 0.5)).r;

        float bandFreq = max(16.0, uEpochCount * 0.72);
        float grain = strataNoise(vec2(vUv.x * 12.0, normY * 42.0));
        float strataBand = 0.5 + 0.5 * sin(normY * bandFreq * 3.14159 + grain * 1.1);
        float seam = smoothstep(0.9, 1.0, abs(sin(normY * bandFreq * 3.14159 * 0.5)));

        vec3 baseColor = mix(uMineralColor * 0.58, uMineralColor * 1.24, strataBand * 0.65 + activity * 0.35);
        if (uLens == 1) {
          vec3 basalt = vec3(0.14, 0.16, 0.2);
          vec3 magma = mix(vec3(0.85, 0.24, 0.08), vec3(1.0, 0.8, 0.35), activity);
          baseColor = mix(basalt, magma, smoothstep(0.2, 0.9, uChurn * (0.5 + 0.5 * activity)));
        } else if (uLens == 2) {
          vec3 safeCol = vec3(0.27, 0.56, 0.53);
          vec3 riskCol = vec3(0.78, 0.24, 0.18);
          baseColor = mix(safeCol, riskCol, smoothstep(0.4, 0.9, uBusFactor)) * (0.75 + 0.35 * strataBand);
        } else if (uLens == 3) {
          baseColor = mix(vec3(0.84, 0.80, 0.71), vec3(0.68, 0.50, 0.24), uFossil) * (0.72 + 0.38 * strataBand);
        }

        baseColor = mix(baseColor, vec3(0.12, 0.13, 0.15), seam * 0.38);

        if (faultScore > 0.52) {
          baseColor = mix(baseColor, vec3(0.96, 0.74, 0.44), smoothstep(0.52, 0.95, faultScore) * 0.65);
        }

        if (uSelectedEpoch >= 0.0) {
          float selNorm = (uSelectedEpoch + 0.5) / max(1.0, uEpochCount);
          float selBand = smoothstep(0.03, 0.0, abs(normY - selNorm));
          baseColor = mix(baseColor, vec3(1.0, 0.82, 0.4), selBand * 0.88);
        }

        vec3 n = normalize(vNormal);
        vec3 lightDir = normalize(vec3(0.6, 0.75, 0.45));
        float diff = max(dot(n, lightDir), 0.0);
        vec3 viewDir = normalize(cameraPosition - vWorldPos);
        float rim = pow(1.0 - max(dot(n, viewDir), 0.0), 2.5);
        vec3 lit = baseColor * (0.5 + diff * 0.65) + vec3(0.32, 0.24, 0.16) * rim * 0.45;
        gl_FragColor = vec4(lit, 1.0);
      }
    `,
  });
}
