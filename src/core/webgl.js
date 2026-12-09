export function buildPipeline(gl, vertexCode, fragmentCode) {
  function stage(kind, source) {
    const shader = gl.createShader(kind);

    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    
    if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
      const message = gl.getShaderInfoLog(shader);

      gl.deleteShader(shader);

      throw new Error(`Shader compilation failed: ${message}`);
    }

    return shader;
  }

  const vertex = stage(gl.VERTEX_SHADER, vertexCode);
  const fragment = stage(gl.FRAGMENT_SHADER, fragmentCode);
  const program = gl.createProgram();

  gl.attachShader(program, vertex);
  gl.attachShader(program, fragment);
  gl.linkProgram(program);
  gl.deleteShader(vertex);
  gl.deleteShader(fragment);

  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
    const error = gl.getProgramInfoLog(program);

    gl.deleteProgram(program);

    throw new Error(`Shader linking failed: ${error}`);
  }

  return {
    program,
    uniform: name => gl.getUniformLocation(program, name),
    attribute: name => gl.getAttribLocation(program, name)
  };
}

export function uploadMesh(gl, mesh) {
  const vertices = gl.createBuffer();
  const indices = gl.createBuffer();

  gl.bindBuffer(gl.ARRAY_BUFFER, vertices);
  gl.bufferData(gl.ARRAY_BUFFER, mesh.vertices, gl.STATIC_DRAW);
  gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, indices);
  gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.triangles, gl.STATIC_DRAW);

  return {
    vertices,
    indices,
    size: mesh.triangles.length,
    destroy() {
      gl.deleteBuffer(vertices);
      gl.deleteBuffer(indices);
    }
  };
}

export function configureAttributes(gl, pipeline, layout) {
  for (const attribute of layout) {
    const location = pipeline.attribute(attribute.name);

    if (location < 0) continue;

    gl.enableVertexAttribArray(location);
    gl.vertexAttribPointer(location, attribute.width, gl.FLOAT, false,
      attribute.stride * Float32Array.BYTES_PER_ELEMENT,
      attribute.offset * Float32Array.BYTES_PER_ELEMENT);
  }
}

export async function imageTexture(gl, uri, textureSlot) {
  const image = new Image();

  image.src = uri;

  await new Promise((resolve, reject) => {
    image.onload = resolve;
    image.onerror = () => reject(new Error(`Unable to load ${uri}`));
  });

  const handle = gl.createTexture();

  gl.activeTexture(gl.TEXTURE0 + textureSlot);
  gl.bindTexture(gl.TEXTURE_2D, handle);
  gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
  gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, image);

  const pow2 = n => (n & (n - 1)) === 0;

  if (pow2(image.width) && pow2(image.height)) {
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
  } else {
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
  }

  gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
  
  return handle;
}
