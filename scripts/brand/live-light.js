const rad = Math.PI / 180;
// Largest terms from Meeus's lunar series, one term per row.
const lunarTerms = (table) => table.trim().split('\n').map((row) => row.split(' ').map(Number));
const lunarLongitudeTerms = lunarTerms(`
0 0 1 0 6288774 -20905355
2 0 -1 0 1274027 -3699111
2 0 0 0 658314 -2955968
0 0 2 0 213618 -569925
0 1 0 0 -185116 48888
0 0 0 2 -114332 -3149
2 0 -2 0 58793 246158
2 -1 -1 0 57066 -152138
2 0 1 0 53322 -170733
2 -1 0 0 45758 -204586
0 1 -1 0 -40923 -129620
1 0 0 0 -34720 108743
0 1 1 0 -30383 104755
2 0 0 -2 15327 10321
0 0 1 2 -12528 0
0 0 1 -2 10980 79661
4 0 -1 0 10675 -34782
0 0 3 0 10034 -23210
4 0 -2 0 8548 -21636
2 1 -1 0 -7888 24208
2 1 0 0 -6766 30824
1 0 -1 0 -5163 -8379
1 1 0 0 4987 -16675
2 -1 1 0 4036 -12831
`);
const lunarLatitudeTerms = lunarTerms(`
0 0 0 1 5128122
0 0 1 1 280602
0 0 1 -1 277693
2 0 0 -1 173237
2 0 -1 1 55413
2 0 -1 -1 46271
2 0 0 1 32573
0 0 2 1 17198
2 0 1 -1 9266
0 0 2 -1 8822
2 -1 0 -1 8216
2 0 -2 -1 4324
2 0 1 1 4200
2 1 0 -1 -3359
2 -1 -1 1 2463
2 -1 0 1 2211
2 -1 -1 -1 2065
0 1 -1 -1 -1870
4 0 -1 -1 1828
0 1 0 1 -1794
0 0 0 3 -1749
`);
function skyAt(milliseconds) {
  const latitudeOfJackson = 43.4799 * rad;
  const longitudeOfJackson = -110.7624;
  const { sin, cos, hypot } = Math;
  const sinLatitude = sin(latitudeOfJackson);
  const cosLatitude = cos(latitudeOfJackson);
  // Orbital series use terrestrial time. Rotation uses UTC.
  const days = milliseconds / 86400000 - 10957.5;
  const t = (days + 69 / 86400) / 36525;
  const t2 = t * t;
  const t3 = t2 * t;
  const t4 = t3 * t;
  const solarMean = (280.46646 + 36000.76983 * t + 0.0003032 * t2) * rad;
  const solarAnomaly = (357.5291092 + 35999.0502909 * t - 0.0001536 * t2 + t3 / 24490000) * rad;
  const solarCenter = (1.914602 - 0.004817 * t - 0.000014 * t2) * sin(solarAnomaly)
    + (0.019993 - 0.000101 * t) * sin(2 * solarAnomaly)
    + 0.000289 * sin(3 * solarAnomaly);
  const solarDistance = 149597871 * (1.00014 - 0.01671 * cos(solarAnomaly) - 0.00014 * cos(2 * solarAnomaly));
  const meanMoon = (218.3164477 + 481267.88123421 * t - 0.0015786 * t2 + t3 / 538841 - t4 / 65194000) * rad;
  const elongation = (297.8501921 + 445267.1114034 * t - 0.0018819 * t2 + t3 / 545868 - t4 / 113065000) * rad;
  const lunarAnomaly = (134.9633964 + 477198.8675055 * t + 0.0087414 * t2 + t3 / 69699 - t4 / 14712000) * rad;
  const latitudeArgument = (93.272095 + 483202.0175233 * t - 0.0036539 * t2 - t3 / 3526000 + t4 / 863310000) * rad;
  const eccentricity = 1 - 0.002516 * t - 0.0000074 * t2;
  const a1 = (119.75 + 131.849 * t) * rad;
  const a2 = (53.09 + 479264.29 * t) * rad;
  const a3 = (313.45 + 481266.484 * t) * rad;
  let longitude = 3958 * sin(a1) + 1962 * sin(meanMoon - latitudeArgument) + 318 * sin(a2);
  let latitude = -2235 * sin(meanMoon) + 382 * sin(a3) + 175 * sin(a1 - latitudeArgument)
    + 175 * sin(a1 + latitudeArgument) + 127 * sin(meanMoon - lunarAnomaly) - 115 * sin(meanMoon + lunarAnomaly);
  let distance = 385000.56;

  for (const [d, m, n, f, longitudeTerm, distanceTerm] of lunarLongitudeTerms) {
    const argument = d * elongation + m * solarAnomaly + n * lunarAnomaly + f * latitudeArgument;
    const correction = eccentricity ** Math.abs(m);
    longitude += correction * longitudeTerm * sin(argument);
    distance += correction * distanceTerm * cos(argument) / 1000;
  }
  for (const [d, m, n, f, latitudeTerm] of lunarLatitudeTerms) {
    const argument = d * elongation + m * solarAnomaly + n * lunarAnomaly + f * latitudeArgument;
    latitude += eccentricity ** Math.abs(m) * latitudeTerm * sin(argument);
  }

  const tilt = (23.43929111 - 0.013004167 * t - 0.000000164 * t2 + 0.000000504 * t3) * rad;
  const sidereal = (280.46061837 + 360.98564736629 * days + 0.000387933 * t2 - t3 / 38710000 + longitudeOfJackson) * rad;

  const sinTilt = sin(tilt);
  const cosTilt = cos(tilt);
  const sinSidereal = sin(sidereal);
  const cosSidereal = cos(sidereal);

  function toLocal(lon, lat, radius) {
    const ex = radius * cos(lon) * cos(lat);
    const ey = radius * sin(lon) * cos(lat);
    const ez = radius * sin(lat);
    const qy = ey * cosTilt - ez * sinTilt;
    const qz = ey * sinTilt + ez * cosTilt;
    const meridian = ex * cosSidereal + qy * sinSidereal;
    return [
      qy * cosSidereal - ex * sinSidereal,
      qz * cosLatitude - meridian * sinLatitude,
      qz * sinLatitude + meridian * cosLatitude
    ];
  }

  function direction(from, to) {
    const x = to[0] - from[0];
    const y = to[1] - from[1];
    const z = to[2] - from[2];
    const length = hypot(x, y, z);
    return [x / length, y / length, z / length];
  }

  const sunGeocentric = toLocal(solarMean + solarCenter * rad, 0, solarDistance);
  const moonGeocentric = toLocal(meanMoon + longitude * rad / 1e6, latitude * rad / 1e6, distance);
  const earthEccentricitySquared = 0.00669438;
  const earthRadius = 6378.137 / Math.sqrt(1 - earthEccentricitySquared * sinLatitude ** 2);
  const observer = [
    0,
    -earthRadius * earthEccentricitySquared * sinLatitude * cosLatitude,
    earthRadius * (1 - earthEccentricitySquared * sinLatitude ** 2)
  ];
  return {
    sun: direction(observer, sunGeocentric),
    moon: direction(observer, moonGeocentric),
    light: direction(moonGeocentric, sunGeocentric)
  };
}

const vertexSource = `
attribute vec2 aPosition;
varying vec2 vScreen;

void main() {
  vScreen = vec2(aPosition.x + 1.0, 1.0 - aPosition.y) * 0.5;
  gl_Position = vec4(aPosition, 0.0, 1.0);
}
`;

const fragmentSource = `
precision highp float;
varying vec2 vScreen;
uniform sampler2D uPhoto;
uniform sampler2D uRidge;
uniform highp sampler2D uNoise;
uniform vec4 uCrop;
uniform vec2 uSize;
uniform vec2 uPointer;
uniform vec3 uSun;
uniform vec3 uMoon;
uniform vec3 uLimb;
uniform float uDrift;

const vec3 amber = vec3(1.0, .58, .27);

float ridge(float x) {
  return texture2D(uRidge, vec2((x * 90.0 + .5) / 91.0, .5)).r;
}

float glow(vec2 offset, vec2 radius) {
  vec2 q = offset / radius;
  return exp(-dot(q, q));
}

float hash(vec2 cell) {
  vec3 p = fract(vec3(cell.xyx) * .1031);
  p += dot(p, p.yzx + 33.33);
  return fract((p.x + p.y) * p.z);
}

float stars(vec2 pixel) {
  vec2 cells = pixel / 15.0;
  vec2 id = floor(cells);
  float seed = hash(id);
  if (seed < .79) return 0.0;
  vec2 center = vec2(hash(id + 17.0), hash(id + 43.0)) * .70 + .15;
  float r = length(fract(cells) - center) * 15.0;
  float dotLight = 1.0 - smoothstep(.18, .78 + seed * .26, r);
  float halo = 1.0 - smoothstep(.45, 2.0, r);
  return dotLight * mix(.15, .65, seed * seed) + halo * halo * .045;
}

vec3 moonDisc(vec2 delta, float moonRadius) {
  vec2 local = delta / moonRadius;
  float rr = dot(local, local);
  vec3 normal = vec3(local.x, -local.y, sqrt(max(0.0, 1.0 - rr)));
  float illumination = smoothstep(-.04, .09, dot(normal, uLimb));
  float seas = glow(local + vec2(.27, -.19), vec2(.28, .45))
    + .62 * glow(local - vec2(.25, .19), vec2(.45, .26));
  float surface = .89 - .25 * seas + .035 * sin(local.x * 69.0) * sin(local.y * 53.0);
  float alpha = 1.0 - smoothstep(.86, 1.06, rr);
  return vec3(.86, .91, 1.0) * surface * (.028 + .87 * illumination) * alpha;
}

void main() {
  vec2 art = uCrop.xy + vScreen * uCrop.zw;
  // Broad contour for light and depth.
  float ridgeLine = .582 - .167 * smoothstep(.23, .85, art.x)
    - .020 * glow(vec2(art.x - .455, 0.0), vec2(.14))
    - .051 * glow(vec2(art.x - .898, 0.0), vec2(.07))
    + .041 * smoothstep(.92, 1.0, art.x);
  float ground = smoothstep(.57, .82, art.y);
  float depth = .16 + .32 * smoothstep(-.03, .07, art.y - ridgeLine) + .52 * ground;
  art += uPointer / uSize * uCrop.zw * depth;
  float rel = art.y - ridge(art.x);
  float openSky = 1.0 - smoothstep(-.013, -.002, rel);

  vec3 photo = texture2D(uPhoto, art).rgb;
  float value = dot(photo, vec3(.2126, .7152, .0722));
  float altitude = uSun.z;
  float day = smoothstep(-7.0, 11.0, altitude);
  float dark = 1.0 - smoothstep(-17.0, -5.0, altitude);
  float gold = smoothstep(-9.0, -.8, altitude) * (1.0 - smoothstep(4.0, 23.0, altitude));
  float dawn = gold * (1.0 - smoothstep(.44, .56, uSun.x));
  float dusk = gold - dawn;
  float blueHour = smoothstep(-15.0, -6.0, altitude) * (1.0 - smoothstep(-6.0, 3.0, altitude));
  float skySlope = art.y + .17 * art.x;
  float sky = 1.0 - smoothstep(.33, .53, skySlope + .038 * (1.0 - max(day, gold)));

  vec2 moon = (vScreen - uMoon.xy) * uSize - uPointer * .16;
  vec2 sun = (vScreen - uSun.xy) * uSize - uPointer * .16;
  float spread = max(186.0, uSize.x * .32);
  float sunward = glow(vec2(sun.x, 0.0), vec2(spread));
  float sidelight = .35 + .65 * sunward;
  float skyHeight = 1.0 - smoothstep(.25, .57, skySlope);
  float phase = clamp(.5 + .5 * uLimb.z, 0.0, 1.0);
  float moonUp = smoothstep(-.8, 2.5, uMoon.z);
  float moonWash = moonUp * dark * phase * glow(moon, vec2(spread * .8, uSize.y * .27));

  vec3 dayLand = mix(vec3(value), photo, .58) * vec3(1.04, 1.05, 1.07)
    + vec3(.019, .022, .026);
  float shoulder = max(value - .18, 0.0) * (1.0 - smoothstep(.025, .14, rel));
  vec3 nightLand = (photo - .66 * shoulder) * vec3(.30, .41, .60) + vec3(.014, .021, .037);
  vec3 land = mix(nightLand, dayLand, day);
  float snow = smoothstep(.35, .72, value) * (1.0 - smoothstep(.52, .60, art.y));
  land *= 1.0 - .42 * dawn;
  land += vec3(1.0, .54, .39) * dawn * snow * smoothstep(.006, .034, rel) * (.31 + .14 * sidelight);
  land = mix(land, photo * vec3(.15, .19, .26), dusk * .88);
  land += amber * dusk * sidelight * snow * smoothstep(.009, .035, rel)
    * (1.0 - smoothstep(.035, .082, rel)) * .17;
  land += vec3(.18, .29, .48) * moonWash * (.14 + .44 * smoothstep(.23, .61, value) * (1.0 - .72 * ground));

  vec3 daySky = mix(vec3(.70, .77, .81), vec3(.35, .50, .65), skyHeight);
  vec3 nightSky = mix(vec3(.105, .151, .23), vec3(.025, .044, .091), skyHeight);
  vec3 atmosphere = mix(nightSky, daySky, day) + (value - .60) * mix(.23, .65, day);
  atmosphere += vec3(.045, .08, .16) * blueHour * (.56 + .44 * skyHeight);
  atmosphere += vec3(.07, .08, .10) * day * glow(sun, vec2(spread, uSize.y * .29));
  atmosphere += vec3(.30, .40, .59) * moonWash * .27;

  float drift = uDrift * .051;
  float bank = sin(art.x * 18.0 + drift) * .010 + sin(art.x * 43.0 - drift) * .004;
  float mist = glow(vec2(0.0, art.y - .598 + .055 * art.x + bank), vec2(1.0, .023));
  float ribbon = glow(vec2(0.0, art.y - .634 + .055 * art.x - bank), vec2(1.0, .011));
  vec3 haze = mix(vec3(.28, .39, .56), vec3(.66, .71, .73), day);
  vec3 color = mix(land, atmosphere, sky);
  if (dusk > 0.0 && openSky > 0.0) {
    float ridgeAtSun = ridge(uCrop.x + uSun.x * uCrop.z);
    float rise = (ridgeAtSun - max(.014, .02 * uCrop.w) - art.y) / uCrop.w;
    float band = glow(vec2(0.0, rise), vec2(1.0, rise > 0.0 ? .115 : .06));
    vec3 warmth = mix(vec3(.60, .48, .41), amber, sunward);
    color += warmth * dusk * sunward * band * openSky * .45;
  }
  color = mix(color, haze, (mist * .084 + ribbon * .043) * (1.0 - sky));

  if (openSky > 0.0) {
    float moonRadius = clamp(uSize.x * .017, 9.0, 19.0);
    float moonPresence = moonUp * (1.0 - smoothstep(-8.0, -4.0, altitude)) * smoothstep(.002, .055, phase);
    if (dark > .001) {
      float starLight = stars(vScreen * uSize + uPointer * .16);
      float moonVeil = glow(moon, vec2(54.0)) * phase * moonUp;
      float behindMoon = 1.0 - smoothstep(moonRadius - 1.0, moonRadius + 1.0, length(moon));
      color += vec3(.73, .82, 1.0) * starLight * dark * openSky
        * smoothstep(.012, .15, -rel) * (1.0 - max(.76 * moonVeil, behindMoon * moonPresence));
    }

    if (moonPresence > .001 && dot(moon, moon) < 10000.0) {
      float bloom = glow(moon, vec2(moonRadius * 2.3)) * phase * (.04 + .19 * dark);
      color += (moonDisc(moon, moonRadius) * (.6 + dark * .4) + vec3(.53, .68, 1.0) * bloom)
        * moonPresence * openSky;
    }
  }

  float leftShade = .89 * (1.0 - smoothstep(.12, .88, vScreen.x));
  float floorShade = .56 * smoothstep(mix(.40, .57, vScreen.x), 1.0, vScreen.y);
  if (uSize.x <= 860.0) {
    leftShade = .35 * (1.0 - smoothstep(0.0, .42, vScreen.y));
    floorShade = .97 * smoothstep(.30, .77, vScreen.y);
  }
  color = mix(color, vec3(13.0, 22.0, 38.0) / 255.0, mix(leftShade, 1.0, floorShade));
  float dither = texture2D(uNoise, fract(gl_FragCoord.xy / 16.0)).r - .5;
  gl_FragColor = vec4(clamp(color + dither / 255.0, 0.0, 1.0), 1.0);
}
`;

const projectionSpan = 1.38;
const skyKeys = ['sun', 'moon', 'light'];
const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const ease = (current, target, amount) => {
  for (let i = 0; i < current.length; i++) current[i] += (target[i] - current[i]) * amount;
};

function easeDirection(current, target, amount) {
  if (dot(current, target) < -0.999) {
    // Handle an antipodal clock correction.
    const [east, north] = current;
    target = Math.hypot(east, north) > 0.01 ? [north, -east, 0] : [1, 0, 0];
  }
  ease(current, target, amount);
  const length = Math.hypot(...current);
  for (let i = 0; i < 3; i++) current[i] /= length;
}

function project(vector, horizon, zenith) {
  const [east, north, up] = vector;
  const bearingFromSouth = Math.atan2(-east, -north);
  const altitude = Math.atan2(up, Math.hypot(east, north));
  // East is left, with north offscreen.
  return [
    0.5 + bearingFromSouth * projectionSpan / (2 * Math.PI),
    horizon - up * (horizon - zenith),
    altitude / rad
  ];
}

function moonLimb(moon, light) {
  const [east, north, up] = moon;
  const azimuth = Math.atan2(east, north);
  const sin = Math.sin(azimuth);
  const cos = Math.cos(azimuth);
  const right = [cos, -sin, 0];
  const skyUp = [-sin * up, -cos * up, Math.hypot(east, north)];
  return [dot(light, right), dot(light, skyUp), -dot(light, moon)];
}

function captionAt(formatter, milliseconds, sun, moon, limb) {
  const altitude = sun[2];
  let scene = 'It is night over the range.';
  if (altitude >= 19) scene = 'The sun is high over the range.';
  else if (altitude >= -0.83) scene = 'The sun is low over the range.';
  else if (altitude >= -12) scene = sun[0] < 0.5 ? 'The sky is starting to brighten.' : 'The last light is fading.';
  else if (moon[2] > 2 && limb[2] > -0.88) scene = 'The moon is up over Jackson.';
  return `Jackson, ${formatter.format(milliseconds).toLowerCase()}. ${scene}`;
}

function makeRenderer(gl) {
  function compile(type, source) {
    const shader = gl.createShader(type);
    if (!shader) throw new Error('WebGL allocation failed');
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error('Shader could not compile');
    return shader;
  }

  const vertex = compile(gl.VERTEX_SHADER, vertexSource);
  const fragment = compile(gl.FRAGMENT_SHADER, fragmentSource);
  const program = gl.createProgram();
  const buffer = gl.createBuffer();
  if (!program || !buffer) throw new Error('WebGL allocation failed');
  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error('Program could not link');
  gl.useProgram(program);

  gl.bindBuffer(gl.ARRAY_BUFFER, buffer);
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const position = gl.getAttribLocation(program, 'aPosition');
  gl.enableVertexAttribArray(position);
  gl.vertexAttribPointer(position, 2, gl.FLOAT, false, 0, 0);

  function makeTexture(unit, uniform, data, height = 1) {
    const texture = gl.createTexture();
    if (!texture) throw new Error('Texture unavailable');
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, texture);
    for (const axis of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, axis, gl.CLAMP_TO_EDGE);
    for (const mode of [gl.TEXTURE_MIN_FILTER, gl.TEXTURE_MAG_FILTER]) gl.texParameteri(gl.TEXTURE_2D, mode, gl.LINEAR);
    gl.uniform1i(gl.getUniformLocation(program, uniform), unit);
    if (data) {
      const bytes = Uint8Array.from(atob(data), (byte) => byte.charCodeAt(0));
      const format = gl.LUMINANCE;
      gl.texImage2D(gl.TEXTURE_2D, 0, format, bytes.length / height, height, 0, format, gl.UNSIGNED_BYTE, bytes);
    }
  }

  gl.pixelStorei(gl.UNPACK_ALIGNMENT, 1);
  // Conservative occlusion trace from the approved photograph.
  makeTexture(1, 'uRidge', 'lZSTk5OTk5OTk5OTk5KSkpGRkZGRkJCQkJCQkI6NjIyIh4WFhYWDg4GAgHx7enp6enl5eXh2dXV1dHR0dHZwb25ubm9pZ2dnaWpnZmRgXltbW1xfY2NnaW5ycg==');
  // 16 by 16 void-and-cluster blue noise.
  makeTexture(2, 'uNoise', '5bxfAXaa0W3nJM0Lbi6QBp42+sVC8xM4s5Fc+cSn7lkliGwXrn5d3QVLeiFAghLVStChVeQtpYfJ6qC+31KydL0K7COO0g9DYhw1ZQOVMfd7Oma/RXG7/5K09IDK62Ad4K2X9gLcWC93EVCiJkSmjEwZWiyBnB+r48s52nLADMzyc9ivx03vaQeZXo0Y/Ggyug2LOxR10z6FwiDmsVGbhEaj4mT7lCi4VPg0eUEA1iLpWyq1SQSp6BZwpM6T8G/DfwiWz3zeajyK2wlhJ6xWN9T1axUzwVedyDC2TuGGEJ9PsD+o7Yka/Q5j8X0buf4reB6P2VMpt0iDqj2Y10dnxg==', 16);
  makeTexture(0, 'uPhoto');
  gl.disable(gl.DITHER);

  const uniforms = Object.fromEntries('uCrop uSize uPointer uSun uMoon uLimb uDrift'.split(' ')
    .map((name) => [name, gl.getUniformLocation(program, name)]));

  return {
    maxSide: gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),
    loadPhoto(photo) {
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, photo);
      return gl.getError() === gl.NO_ERROR;
    },
    resize(pixelWidth, pixelHeight, width, height, crop) {
      gl.viewport(0, 0, pixelWidth, pixelHeight);
      gl.uniform2f(uniforms.uSize, width, height);
      gl.uniform4fv(uniforms.uCrop, crop);
    },
    draw(sun, moon, limb, pointer, drift) {
      gl.uniform3fv(uniforms.uSun, sun);
      gl.uniform3fv(uniforms.uMoon, moon);
      gl.uniform3fv(uniforms.uLimb, limb);
      gl.uniform2fv(uniforms.uPointer, pointer);
      gl.uniform1f(uniforms.uDrift, drift);
      gl.drawArrays(gl.TRIANGLES, 0, 3);
    }
  };
}

function start(section) {
  const canvas = section.querySelector('.live-canvas');
  const photo = section.querySelector('.hero-bg img');
  const caption = section.querySelector('.live-caption');
  if (!canvas || !photo) return;

  let renderer;
  try {
    const gl = canvas.getContext('webgl', { alpha: false, antialias: false, depth: false, stencil: false });
    if (!gl) return;
    renderer = makeRenderer(gl);
  } catch {
    return;
  }

  const motion = matchMedia('(prefers-reduced-motion: reduce)');
  const formatter = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/Denver', hour: 'numeric', minute: '2-digit', hour12: true
  });
  const listeners = new AbortController();
  const pointer = [0, 0];
  const pointerTarget = [0, 0];
  let observer;
  let active = true;
  let photoReady = false;
  let needsResize = true;
  let current;
  let target;
  let horizon;
  let zenith;
  let frame = 0;
  let previous;
  let sampleAgain = 0;
  let sampledAt;
  let captionDue = false;
  let drift = 0;

  function stopFrame() {
    if (frame) cancelAnimationFrame(frame);
    frame = 0;
    previous = undefined;
  }

  function fallBack() {
    active = false;
    stopFrame();
    listeners.abort();
    observer?.disconnect();
    section.removeAttribute('data-light-ready');
    canvas.hidden = true;
    if (caption) caption.hidden = true;
  }

  function sample(now) {
    const milliseconds = Date.now();
    if (!Number.isFinite(milliseconds)) return;
    target = skyAt(milliseconds);
    sampledAt = milliseconds;
    sampleAgain = now + 5000;
    captionDue = true;
    if (!current || motion.matches) {
      current = Object.fromEntries(skyKeys.map((key) => [key, [...target[key]]]));
    }
  }

  function sizeScene() {
    const width = section.clientWidth;
    const height = section.clientHeight;
    if (!width || !height || !photo.naturalWidth || !photo.naturalHeight) return false;
    // Match object-fit: cover with parallax bleed.
    const scale = Math.max(width / photo.naturalWidth, height / photo.naturalHeight);
    const artWidth = photo.naturalWidth * scale;
    const artHeight = photo.naturalHeight * scale;
    const [x, y] = getComputedStyle(photo).objectPosition.split(' ').map(parseFloat);
    const positionX = Number.isFinite(x) ? x / 100 : 0.5;
    const positionY = Number.isFinite(y) ? y / 100 : 0.5;
    const bleed = motion.matches ? 0 : Math.min(6, width / 2, height / 2);
    const crop = [
      ((artWidth - width) * positionX + bleed / 2) / artWidth,
      ((artHeight - height) * positionY + bleed / 2) / artHeight,
      (width - bleed) / artWidth,
      (height - bleed) / artHeight
    ];
    horizon = (0.58 - crop[1]) / crop[3];
    const skyTop = (width <= 860 ? 138 : 106) / height;
    zenith = Math.min(horizon - 0.12, Math.max(skyTop, (0.024 - crop[1]) / crop[3]));

    const ratio = Math.min(devicePixelRatio || 1, 2, Math.sqrt(2500000 / (width * height)),
      renderer.maxSide / Math.max(width, height));
    const pixelWidth = Math.max(1, Math.round(width * ratio));
    const pixelHeight = Math.max(1, Math.round(height * ratio));
    if (canvas.width !== pixelWidth) canvas.width = pixelWidth;
    if (canvas.height !== pixelHeight) canvas.height = pixelHeight;
    renderer.resize(pixelWidth, pixelHeight, width, height, crop);
    needsResize = false;
    return true;
  }

  function render(now) {
    frame = 0;
    if (!active || document.hidden || !photoReady) return;
    if (!target || (!motion.matches && now >= sampleAgain)) sample(now);
    if (current) {
      if (canvas.hidden && !section.hasAttribute('data-light-ready')) section.setAttribute('data-light-ready', '');
      if (!needsResize || sizeScene()) {
        const dt = previous === undefined ? 0 : Math.min(0.05, (now - previous) / 1000);
        if (!motion.matches) {
          const amount = 1 - Math.exp(-dt * 0.024);
          for (const key of skyKeys) easeDirection(current[key], target[key], amount);
          ease(pointer, pointerTarget, 1 - Math.exp(-dt * 5));
          drift += dt;
        }
        previous = now;

        const sun = project(current.sun, horizon, zenith);
        const moon = project(current.moon, horizon, zenith);
        const limb = moonLimb(current.moon, current.light);
        renderer.draw(sun, moon, limb, pointer, drift);
        if (captionDue) {
          const text = captionAt(formatter, sampledAt, sun, moon, limb);
          if (caption && caption.textContent !== text) caption.textContent = text;
          captionDue = false;
        }
        if (canvas.hidden) {
          canvas.hidden = false;
          if (caption) caption.hidden = false;
        }
      }
    }
    if (!motion.matches) frame = requestAnimationFrame(render);
  }

  function update() {
    if (!active || document.hidden || !photoReady || frame) return;
    if (motion.matches) render(performance.now());
    else frame = requestAnimationFrame(render);
  }

  function loadPhoto() {
    if (!active || !photo.complete || !photo.naturalWidth) return;
    try {
      photoReady = renderer.loadPhoto(photo);
    } catch {
      photoReady = false;
    }
    if (!photoReady) {
      fallBack();
      return;
    }
    needsResize = true;
    update();
  }

  function resize() {
    needsResize = true;
    update();
  }

  function centerPointer() {
    pointerTarget.fill(0);
  }

  function movePointer(event) {
    if (motion.matches || event.pointerType === 'touch') return;
    const bounds = section.getBoundingClientRect();
    if (bounds.width === 0 || bounds.height === 0) return;
    pointerTarget[0] = Math.max(-1, Math.min(1, 2 * (event.clientX - bounds.left) / bounds.width - 1)) * 2.7;
    pointerTarget[1] = Math.max(-1, Math.min(1, 2 * (event.clientY - bounds.top) / bounds.height - 1)) * 2.1;
  }

  function visibility() {
    stopFrame();
    centerPointer();
    if (!document.hidden && !motion.matches) sampleAgain = 0;
    update();
  }

  function motionChanged() {
    stopFrame();
    centerPointer();
    if (motion.matches) {
      pointer.fill(0);
      drift = 0;
      target = undefined;
    }
    sampleAgain = 0;
    resize();
  }

  const options = { signal: listeners.signal };
  canvas.addEventListener('webglcontextlost', fallBack, options);
  document.addEventListener('visibilitychange', visibility, options);
  motion.addEventListener('change', motionChanged, options);
  photo.addEventListener('load', loadPhoto, options);
  photo.addEventListener('error', fallBack, options);
  section.addEventListener('pointermove', movePointer, options);
  section.addEventListener('pointerleave', centerPointer, options);
  section.addEventListener('pointercancel', centerPointer, options);
  window.addEventListener('resize', resize, options);
  if (typeof ResizeObserver === 'function') {
    observer = new ResizeObserver(resize);
    observer.observe(section);
  }
  loadPhoto();
}

const section = document.querySelector('[data-live-light]');
if (section) start(section);
