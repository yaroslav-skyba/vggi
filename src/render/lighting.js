export const modelVertex = `
attribute vec3 position;
attribute vec3 smoothNormal;
attribute vec4 uvTangent;
attribute vec2 uvPosition;
uniform mat4 modelView;
uniform mat4 projection;
varying vec3 eyePoint;
varying vec3 eyeNormal;
varying vec3 eyeTangent;
varying float parity;
varying vec2 materialUV;
void main() {
  vec4 eye = modelView * vec4(position, 1.0);
  eyePoint = eye.xyz;
  eyeNormal = mat3(modelView) * smoothNormal;
  eyeTangent = mat3(modelView) * uvTangent.xyz;
  parity = uvTangent.w;
  materialUV = uvPosition;
  gl_Position = projection * eye;
}`;

export const modelFragment = `
precision highp float;
uniform vec3 lampInEyeSpace;
uniform sampler2D colorSampler;
uniform sampler2D glossSampler;
uniform sampler2D bumpSampler;
uniform bool showColor;
uniform bool showGloss;
uniform bool showBump;
varying vec3 eyePoint;
varying vec3 eyeNormal;
varying vec3 eyeTangent;
varying float parity;
varying vec2 materialUV;

void main() {
  // Variant 15: tangent-priority Gram-Schmidt. The normal is adjusted, not T.
  vec3 tangent = normalize(eyeTangent);
  vec3 sourceNormal = normalize(eyeNormal);
  vec3 correctedNormal = normalize(sourceNormal - dot(sourceNormal, tangent) * tangent);
  vec3 bitangent = cross(correctedNormal, tangent) * (parity < 0.0 ? -1.0 : 1.0);
  mat3 frame = mat3(tangent, bitangent, correctedNormal);
  vec3 normal = correctedNormal;
  if (showBump) {
    vec3 localNormal = texture2D(bumpSampler, materialUV).rgb * 2.0 - 1.0;
    normal = normalize(frame * normalize(localNormal));
  }
  vec3 albedo = showColor ? texture2D(colorSampler, materialUV).rgb : vec3(0.25, 0.63, 0.51);
  vec3 reflectance = showGloss ? texture2D(glossSampler, materialUV).rgb : vec3(1.0);
  vec3 lightDir = normalize(lampInEyeSpace - eyePoint);
  vec3 viewDir = normalize(-eyePoint);
  float diffuseAmount = max(dot(normal, lightDir), 0.0);
  float specularAmount = 0.0;
  if (diffuseAmount > 0.0) {
    vec3 reflected = reflect(-lightDir, normal);
    specularAmount = pow(max(dot(viewDir, reflected), 0.0), 40.0);
  }
  vec3 backgroundLight = 0.21 * albedo;
  vec3 matteLight = 0.78 * diffuseAmount * albedo;
  vec3 polishedLight = 0.72 * specularAmount * reflectance;
  gl_FragColor = vec4(backgroundLight + matteLight + polishedLight, 1.0);
}`;

export const beaconVertex = `
attribute vec3 vertex;
uniform mat4 modelView;
uniform mat4 projection;
uniform vec3 beaconPosition;
void main() {
  vec3 location = vertex * 0.14 + beaconPosition;
  gl_Position = projection * modelView * vec4(location, 1.0);
}`;

export const beaconFragment = `
precision mediump float;
void main() { gl_FragColor = vec4(1.0, 0.83, 0.28, 1.0); }
`;
