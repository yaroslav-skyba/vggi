export const surfaceVertexShader = `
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

export const surfaceFragmentShader = `
precision highp float;

uniform vec3 lampInEyeSpace;
uniform sampler2D colorSampler;
uniform sampler2D glossSampler;
uniform sampler2D bumpSampler;
uniform bool showColor;
uniform bool showGloss;
uniform bool showBump;
uniform vec2 focusUV;
uniform float samplingScale;

varying vec3 eyePoint;
varying vec3 eyeNormal;
varying vec3 eyeTangent;
varying float parity;
varying vec2 materialUV;

void main() {
  // Keep the tangent direction; orthogonalize the normal against it.
  vec3 tangent = normalize(eyeTangent);
  vec3 sourceNormal = normalize(eyeNormal);
  vec3 normalBasis = normalize(sourceNormal - dot(sourceNormal, tangent) * tangent);
  vec3 bitangent = cross(normalBasis, tangent) * (parity < 0.0 ? -1.0 : 1.0);
  mat3 tangentFrame = mat3(tangent, bitangent, normalBasis);

  // One transformed UV for all three texture channels.
  vec2 sampleUV = focusUV + samplingScale * (materialUV - focusUV);
  vec3 normal = normalBasis;
  if (showBump) {
    vec3 localNormal = texture2D(bumpSampler, sampleUV).rgb * 2.0 - 1.0;
    normal = normalize(tangentFrame * normalize(localNormal));
  }

  vec3 albedo = showColor ? texture2D(colorSampler, sampleUV).rgb : vec3(0.25, 0.63, 0.51);
  vec3 reflectance = showGloss ? texture2D(glossSampler, sampleUV).rgb : vec3(1.0);
  vec3 lightDir = normalize(lampInEyeSpace - eyePoint);
  vec3 viewDir = normalize(-eyePoint);
  float lambert = max(dot(normal, lightDir), 0.0);
  float highlight = 0.0;

  if (lambert > 0.0) {
    vec3 reflected = reflect(-lightDir, normal);
    highlight = pow(max(dot(viewDir, reflected), 0.0), 40.0);
  }

  vec3 ambient = 0.21 * albedo;
  vec3 diffuse = 0.78 * lambert * albedo;
  vec3 specular = 0.72 * highlight * reflectance;
  gl_FragColor = vec4(ambient + diffuse + specular, 1.0);
}`;

export const pointVertexShader = `
attribute vec3 vertex;
uniform mat4 modelView;
uniform mat4 projection;
uniform vec3 spherePosition;
uniform float sphereSize;
void main() {
  vec3 position = spherePosition + sphereSize * vertex;
  gl_Position = projection * modelView * vec4(position, 1.0);
}`;

export const pointFragmentShader = `
precision mediump float;
uniform vec3 pointColor;
void main() { gl_FragColor = vec4(pointColor, 1.0); }`;
