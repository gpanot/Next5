/**
 * WebGL side of the fly-through: every pixel casts a ray from the camera into a box-shaped room, and reads the photo where
 * that point was when the picture was taken. Averaging several camera positions between two frames gives real motion blur.
 */

const MAX_SAMPLES = 20;

const VERTEX = 'attribute vec2 corner; varying vec2 p; void main(){ p = corner; gl_Position = vec4(corner, 0.0, 1.0); }';

const FRAGMENT = `precision highp float;
uniform sampler2D photoA, photoB;
uniform float aspectA, aspectB, wallA, wallB, mixB, samples;
uniform vec2 viewA, viewB;
uniform vec3 fromA, toA, fromB, toB;
varying vec2 p;

vec3 look(sampler2D photo, float aspect, float wall, vec2 view, vec3 cam){
  vec3 ray = vec3(p * view, 1.0);
  ray.x = abs(ray.x) < 1e-5 ? 1e-5 : ray.x;
  ray.y = abs(ray.y) < 1e-5 ? 1e-5 : ray.y;
  float side = (sign(ray.x) * aspect * 0.5 - cam.x) / ray.x;
  float floorOrCeiling = (sign(ray.y) * 0.5 - cam.y) / ray.y;
  vec3 hit = cam + ray * min(wall - cam.z, min(side, floorOrCeiling));
  vec2 seen = hit.xy / max(hit.z, 1.0);
  return texture2D(photo, clamp(vec2(seen.x / aspect + 0.5, 0.5 - seen.y), 0.001, 0.999)).rgb;
}

float noise(vec2 v){ return fract(sin(dot(v, vec2(12.9898, 78.233))) * 43758.5453); }

void main(){
  vec3 a = vec3(0.0), b = vec3(0.0);
  float jitter = noise(gl_FragCoord.xy);
  for (int i = 0; i < ${MAX_SAMPLES}; i++) {
    if (float(i) >= samples) break;
    float s = (float(i) + jitter) / samples;
    vec3 ca = look(photoA, aspectA, wallA, viewA, mix(fromA, toA, s));
    a += ca * ca;
    if (mixB > 0.0) { vec3 cb = look(photoB, aspectB, wallB, viewB, mix(fromB, toB, s)); b += cb * cb; }
  }
  gl_FragColor = vec4(sqrt(mix(a, b, mixB) / samples), 1.0);
}`;

type Vec3 = readonly [number, number, number];
export type PhotoTexture = { texture: WebGLTexture; aspect: number };
/** One photo as the camera crosses it: where the camera is when the shutter opens and closes. */
export type ShotView = { photo: PhotoTexture; wall: number; view: { x: number; y: number }; open: Vec3; close: Vec3 };
export type FlyRenderer = {
  upload: (image: HTMLImageElement) => PhotoTexture;
  draw: (a: ShotView, b: ShotView, mix: number, samples: number) => void;
};

const compile = (gl: WebGLRenderingContext, type: number, source: string): WebGLShader => {
  const shader = gl.createShader(type);
  if (!shader) throw new Error('WebGL could not create a shader');
  gl.shaderSource(shader, source);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw new Error(`Fly-through shader: ${gl.getShaderInfoLog(shader) ?? 'unknown error'}`);
  return shader;
};

const createProgram = (gl: WebGLRenderingContext): WebGLProgram => {
  const program = gl.createProgram();
  if (!program) throw new Error('WebGL could not create a program');
  gl.attachShader(program, compile(gl, gl.VERTEX_SHADER, VERTEX));
  gl.attachShader(program, compile(gl, gl.FRAGMENT_SHADER, FRAGMENT));
  gl.bindAttribLocation(program, 0, 'corner');
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw new Error(`Fly-through program: ${gl.getProgramInfoLog(program) ?? 'unknown error'}`);
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]), gl.STATIC_DRAW);
  gl.enableVertexAttribArray(0);
  gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  return program;
};

/** Phone uploads can be 4000 px tall: more than the video can show, and it would shimmer without this. */
const MAX_PHOTO_HEIGHT = 2400;

const fitted = (image: HTMLImageElement): HTMLImageElement | HTMLCanvasElement => {
  if (image.naturalHeight <= MAX_PHOTO_HEIGHT) return image;
  const canvas = document.createElement('canvas');
  canvas.height = MAX_PHOTO_HEIGHT;
  canvas.width = Math.round((image.naturalWidth * MAX_PHOTO_HEIGHT) / image.naturalHeight);
  canvas.getContext('2d')?.drawImage(image, 0, 0, canvas.width, canvas.height);
  return canvas;
};

/** Null when this browser has no WebGL. */
export const createFlyRenderer = (canvas: HTMLCanvasElement): FlyRenderer | null => {
  const gl = canvas.getContext('webgl', { preserveDrawingBuffer: true });
  if (!gl) return null;
  const program = createProgram(gl);
  const at = (name: string) => gl.getUniformLocation(program, name);

  const upload = (image: HTMLImageElement): PhotoTexture => {
    const texture = gl.createTexture();
    if (!texture) throw new Error('WebGL could not create a texture');
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, fitted(image));
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    return { texture, aspect: image.naturalWidth / image.naturalHeight };
  };

  const set = (name: 'A' | 'B', unit: number, { photo, wall, view, open, close }: ShotView) => {
    gl.activeTexture(gl.TEXTURE0 + unit);
    gl.bindTexture(gl.TEXTURE_2D, photo.texture);
    gl.uniform1i(at(`photo${name}`), unit);
    gl.uniform1f(at(`aspect${name}`), photo.aspect);
    gl.uniform1f(at(`wall${name}`), wall);
    gl.uniform2f(at(`view${name}`), view.x, view.y);
    gl.uniform3f(at(`from${name}`), ...open);
    gl.uniform3f(at(`to${name}`), ...close);
  };

  const draw: FlyRenderer['draw'] = (a, b, mix, samples) => {
    set('A', 0, a);
    set('B', 1, b);
    gl.uniform1f(at('mixB'), mix);
    gl.uniform1f(at('samples'), Math.min(MAX_SAMPLES, samples));
    gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
    gl.finish();
  };
  return { upload, draw };
};
