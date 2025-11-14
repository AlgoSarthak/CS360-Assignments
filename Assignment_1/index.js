//@ts-check

//@ts-check

//@ts-check

//@ts-check

//@ts-check

/**
 * @param {string} vertexShaderCode
 */
function vertexShaderSetup(vertexShaderCode) {
  let shader = gl.createShader(gl.VERTEX_SHADER);
  gl.shaderSource(shader, vertexShaderCode);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    alert(`Compilation: ${gl.getShaderInfoLog(shader)}`);
    return null;
  }
  console.log("Compiled vertexShader");
  return shader;
}

/**
 * @param {string} fragmentShaderCode
 */
function fragmentShaderSetup(fragmentShaderCode) {
  let shader = gl.createShader(gl.FRAGMENT_SHADER);
  gl.shaderSource(shader, fragmentShaderCode);
  gl.compileShader(shader);
  if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
    alert(`Compilation: ${gl.getShaderInfoLog(shader)}`);
    return null;
  }
  console.log("Compiled fragmentShader");
  return shader;
}

/**
 * @param {string} vertexShaderCode
 * @param {string} fragmentShaderCode
 */
function initShaders(vertexShaderCode, fragmentShaderCode) {
  let shaderProgram = gl.createProgram();
  console.log("Create shaderProgram");

  let vertexShader = vertexShaderSetup(vertexShaderCode);
  let fragmentShader = fragmentShaderSetup(fragmentShaderCode);

  gl.attachShader(shaderProgram, vertexShader);
  gl.attachShader(shaderProgram, fragmentShader);
  console.log("Attach shaders to shaderProgram");
  gl.linkProgram(shaderProgram);
  console.log("Link shaderProgram");

  if (!gl.getProgramParameter(shaderProgram, gl.LINK_STATUS)) {
    alert(gl.getShaderInfoLog(vertexShader));
    alert(gl.getShaderInfoLog(fragmentShader));
  }

  gl.useProgram(shaderProgram);
  console.log("Using shaderProgram");
  return shaderProgram;
}

function initGL(canvas) {
  try {
    gl = canvas.getContext("webgl2");
  } catch (e) {
    console.error("Faced error initializing:", e);
  }
  if (!gl) {
    alert("WebGL initialization failed!");
  }
  console.log("Got GL2 Context");
}

/**
 * Decide how a triangle will be defined
 * @param {ArrayBuffer} array
 * @param {number} target
 */
function initBuffer(array, target) {
  let arrayBuffer = gl.createBuffer();
  gl.bindBuffer(target, arrayBuffer);
  gl.bufferData(target, array, gl.STATIC_DRAW);
  return arrayBuffer;
}

let fragmentShaderCode = `#version 300 es
precision mediump float;
out vec4 fragColor;
uniform vec4 uColor;

void main() {
  fragColor = uColor;
}`;

let vertexShaderCode = `#version 300 es
in vec2 aPosition;
uniform mat4 uMMatrix;

void main() {
  gl_Position = uMMatrix*vec4(aPosition, 0.0, 1.0);
  gl_PointSize = 2.0;
}`;

let fill_type;

class Square {
  constructor(
    uMMatrixLocation,
    aPositionLocation,
    uColorLocation,
    fillType = "fill"
  ) {
    this.vertices = new Float32Array([
      0.5, 0.5, -0.5, 0.5, -0.5, -0.5, 0.5, -0.5,
    ]);
    this.indices = new Uint16Array([0, 1, 2, 0, 2, 3]);
    this.uMMatrixLocation = uMMatrixLocation;
    this.aPositionLocation = aPositionLocation;
    this.uColorLocation = uColorLocation;
    this.fillType = fillType;
    console.log(`Initialised Square in ${this.fillType}`);
  }
  /**
   * @param {Iterable<number>} mMatrix
   * @param {Iterable<number>} color
   */
  draw(mMatrix, color) {
    if (!this.uMMatrixLocation) alert("uMMatrixLocation uninitialized");
    initBuffer(this.vertices, gl.ARRAY_BUFFER);
    gl.vertexAttribPointer(this.aPositionLocation, 2, gl.FLOAT, false, 0, 0); // stride is 0?
    initBuffer(this.indices, gl.ELEMENT_ARRAY_BUFFER);
    gl.uniformMatrix4fv(this.uMMatrixLocation, false, mMatrix);
    gl.uniform4fv(this.uColorLocation, color);
    gl.drawElements(
      fill_type[this.fillType],
      this.indices.length,
      gl.UNSIGNED_SHORT,
      0
    );
  }
}

class Triangle {
  constructor(
    uMMatrixLocation,
    aPositionLocation,
    uColorLocation,
    fillType = "fill"
  ) {
    this.indices = new Uint16Array([0, 1, 2]);
    this.vertices = new Float32Array([0.0, 0.5, -0.5, -0.5, 0.5, -0.5]);
    this.indexBuffer = initBuffer(this.indices, gl.ELEMENT_ARRAY_BUFFER);
    this.positionBuffer = initBuffer(this.vertices, gl.ARRAY_BUFFER);
    this.uMMatrixLocation = uMMatrixLocation;
    this.aPositionLocation = aPositionLocation;
    this.uColorLocation = uColorLocation;
    this.fillType = fillType;
    console.log(`Initialised Triangle in ${this.fillType}`);
  }

  /**
   * @param {Iterable<number>} mMatrix
   * @param {Iterable<number>} color
   */
  draw(mMatrix, color) {
    if (!this.uMMatrixLocation) alert("uMMatrixLocation uninitialized");
    gl.uniformMatrix4fv(this.uMMatrixLocation, false, mMatrix);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.vertexAttribPointer(this.aPositionLocation, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.uniform4fv(this.uColorLocation, color);

    gl.drawElements(
      fill_type[this.fillType],
      this.indices.length,
      gl.UNSIGNED_SHORT,
      0
    );
  }
}

class Circle {
  constructor(
    uMMatrixLocation,
    aPositionLocation,
    uColorLocation,
    points = 60,
    fillType = "fill"
  ) {
    this.vertices = new Float32Array((points + 1) * 2).fill(0.0);
    for (let i = 1; i <= points; i += 1) {
      let currIdx = i * 2;
      let currDegrees = ((i - 1) * 360) / points;
      this.vertices[currIdx] = Math.cos(degToRad(currDegrees));
      this.vertices[currIdx + 1] = Math.sin(degToRad(currDegrees));
      // console.log(this.vertices[currIdx], this.vertices[currIdx + 1]);
    }
    this.indices = new Uint16Array(3 * points).fill(0);
    for (let i = 0; i < points; i += 1) {
      let currIdx = i * 3;
      this.indices[currIdx] = 0;
      this.indices[currIdx + 1] = i + 1;
      this.indices[currIdx + 2] = i + 2;
    }
    this.indices[this.indices.length - 1] = 1;
    // console.log(this.indices);
    this.indexBuffer = initBuffer(this.indices, gl.ELEMENT_ARRAY_BUFFER);
    this.positionBuffer = initBuffer(this.vertices, gl.ARRAY_BUFFER);
    this.uMMatrixLocation = uMMatrixLocation;
    this.aPositionLocation = aPositionLocation;
    this.uColorLocation = uColorLocation;
    this.fillType = fillType;
    console.log(`Initialised Circle in ${this.fillType}`);
  }

  /**
   * @param {Iterable<number>} mMatrix
   * @param {Iterable<number>} color
   */
  draw(mMatrix, color) {
    if (!this.uMMatrixLocation) alert("uMMatrixLocation uninitialized");
    gl.uniformMatrix4fv(this.uMMatrixLocation, false, mMatrix);
    gl.bindBuffer(gl.ARRAY_BUFFER, this.positionBuffer);
    gl.vertexAttribPointer(this.aPositionLocation, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, this.indexBuffer);
    gl.uniform4fv(this.uColorLocation, color);

    gl.drawElements(
      fill_type[this.fillType],
      this.indices.length,
      gl.UNSIGNED_SHORT,
      0
    );
  }
}

/**
 * @param {string} hexCode
 */
function hexToColorArray(hexCode, alpha = 1.0) {
  // Remove the '#' character if present
  hexCode = hexCode.replace("#", "");

  // Parse the hexCode values for red, green, and blue components
  const red = parseInt(hexCode.substring(0, 2), 16);
  const green = parseInt(hexCode.substring(2, 4), 16);
  const blue = parseInt(hexCode.substring(4, 6), 16);

  // Convert the values to the desired format (0.0 to 1.0)
  /** @type {[number, number, number, number]} */
  const colorArray = [red / 255.0, green / 255.0, blue / 255.0, alpha];
  return colorArray;
}

/**
 * @param {any[]} stack
 * @param {any} M
 */
function pushMatrix(stack, M) {
  let copy = mat4.create(M);
  stack.push(copy);
}

/**
 * @param {any[]} stack
 */
function popMatrix(stack) {
  if (stack.length > 0) return stack.pop();
  else console.warn("Stack has no matrix to pop!");
}

/**
 * @param {number} degrees
 */
function degToRad(degrees) {
  return (degrees * Math.PI) / 180;
}

/** @type {WebGLRenderingContext} */
let gl;
let canvas;
let animation;
let triangle;
let square;
let circle;
let aPositionLocation;
let uMMatrixLocation;
let uColorLocation;

let moon_off_set = 0;
let boat_off_set = -0.1;
let boat_off_set2 = 0.5;
let car_off_set = -0.5;
let boatIncreases = true;
let boat2Increases = true;
let windmill1_off_set = 35;
let windmill2_off_set = 25;

function drawTrapezium(mMatrix, colors, rectSize = 1.2) {
    let matrixStack = [];
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.8, 0.5, 1.0]); 
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [rectSize, 1.0, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-rectSize / 2, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [0.5, 1.0, 1.0]);
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [rectSize / 2, 0, 0]);
    mMatrix = mat4.scale(mMatrix, [0.5, 1.0, 1.0]);
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawTree(mMatrix, canopyHeight = 0.8) {
    let matrixStack = [];
    let colors;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, -0.45, 0.0]); 

    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#794f4e");
    mMatrix = mat4.scale(mMatrix, [0.11, 0.6, 1.0]); 
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    mMatrix = mat4.scale(mMatrix, [1.2, 1.0, 1.0]); 
    mMatrix = mat4.translate(mMatrix, [0.0, canopyHeight, 0.0]);

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.7, 1.0, 1.0]);
    colors = hexToColorArray("#439755"); 
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, 0.1, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.9, 1.0, 1.0]);
    colors = hexToColorArray("#69b15a"); 
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, 0.2, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1.0, 1.0, 1.0]);
    colors = hexToColorArray("#80ca5f"); 
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);

    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawMountain(mMatrix) {
    let matrixStack = [];
    let colors;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [1.3, 0.3, 1.0]);

    colors = hexToColorArray("#72503d");
    triangle.draw(mMatrix, colors);
    mMatrix = mat4.translate(mMatrix, [0, 0.5, 0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(10), [0, 0, 1]);
    mMatrix = mat4.translate(mMatrix, [0, -0.5, 0]);
    colors = hexToColorArray("#886c4d");
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawStar(mMatrix, twinkleScale) {
    let matrixStack = [];
    let colors;

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.2, 0.2, 1.0]);
    colors = hexToColorArray("#ffffffff");

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, -2.0, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1.29 * twinkleScale, 1.18 * twinkleScale, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, -0.5, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1 * twinkleScale, 3 * twinkleScale, 1.0]);
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.rotate(mMatrix, degToRad(90), [0, 0, 1]);
    mMatrix = mat4.translate(mMatrix, [-2.0, 1.5, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1 * twinkleScale, 3 * twinkleScale, 1.0]);
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.rotate(mMatrix, degToRad(-90), [0, 0, 1]);
    mMatrix = mat4.translate(mMatrix, [2.0, 1.5, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1 * twinkleScale, 3 * twinkleScale, 1.0]);
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.rotate(mMatrix, degToRad(-180), [0, 0, 1]);
    mMatrix = mat4.translate(mMatrix, [0.0, 3.5, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1 * twinkleScale, 3 * twinkleScale, 1.0]);
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawHouse(mMatrix) {
    let matrixStack = [];
    let colors;

    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#e0dfe0");
    mMatrix = mat4.scale(mMatrix, [0.8, 0.8, 1.0]);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [1.8, 1, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, 0.8, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1.6, 1.6, 1.0]);
    colors = hexToColorArray("#ec460d");
    drawTrapezium(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);

    colors = hexToColorArray("#ffaa00");
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.5, 0.15, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.25, 0.25, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.5, 0.15, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.25, 0.25, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, -0.2, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.25, 0.6, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawBoat(mMatrix, flagcolor) {
    let matrixStack = [];
    let colors;
    let color_flag;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, -0.5, 0.0]);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.2, 0.6, 0.0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(-25), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [0.01, 1.0, 1.0]);
    colors = hexToColorArray("#000000");
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.03, 1.0, 1.0]);
    mMatrix = mat4.translate(mMatrix, [0.0, 0.6, 0.0]);
    colors = hexToColorArray("#000000");
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.rotate(mMatrix, degToRad(180), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [0.6, 0.6, 1.0]);
    colors = hexToColorArray("#e0dfe0");
    drawTrapezium(mMatrix, colors, 1.8);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.8, 0.8, 1.0]);
    mMatrix = mat4.translate(mMatrix, [0.515, 0.8, 0.0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(-90), [0, 0, 1]);
    color_flag = hexToColorArray(flagcolor);
    triangle.draw(mMatrix, color_flag);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawMoon(mMatrix, offset = 0) {
    let matrixStack = [];
    const numRays = 8;
    let colors;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.5, 0.5, 1.0]);
    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#fcfcfcff");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    for (let i = 0; i < numRays; i++) {
    let angle = (i * 360) / numRays + offset;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.rotate(mMatrix, degToRad(-angle), [0, 0, 1]);
    mMatrix = mat4.translate(mMatrix, [-0.8, -0.8, 0.0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(-225), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [0.05, 0.3, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    }
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawWindmill(mMatrix, offset = 0) {
    const numBlades = 4;
    let matrixStack = [];
    let colors;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.8, 0.8, 1.0]);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, -0.6, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.05, 1.2, 1.0]);
    colors = hexToColorArray("#323232");
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    colors = hexToColorArray("#c4c44a");
    for (let i = 0; i < numBlades; i++) {
    let angle = (i * 360) / numBlades + offset;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.rotate(mMatrix, degToRad(-angle), [0, 0, 1]);
    mMatrix = mat4.translate(mMatrix, [-0.15, -0.15, 0.0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(-45), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [0.15, 0.5, 1.0]);
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    }
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.06, 0.06, 1.0]);
    colors = hexToColorArray("#000000");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawWheel(mMatrix) {
    let matrixStack = [];
    let colors;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.14, 0.14, 1.0]);
    colors = hexToColorArray("#000000");
    circle.draw(mMatrix, colors);
    mMatrix = mat4.scale(mMatrix, [0.8, 0.8, 1.0]);
    colors = hexToColorArray("#808080");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawCar(mMatrix) {
    let matrixStack = [];
    let colors;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.35, -0.2, 0.0]);
    drawWheel(mMatrix);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.35, -0.2, 0.0]);
    drawWheel(mMatrix);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.8, 0.7, 1.0]);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, 0.2, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.65, 0.4, 1.0]);
    colors = hexToColorArray("#1e4cac");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, 0.15, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.7, 0.6, 1.0]);
    colors = hexToColorArray("#cbcce3");
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [1.3, 0.9, 1.0]);
    colors = hexToColorArray("#377dde");
    mMatrix = drawTrapezium(mMatrix, colors, 1.5);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawBushes(mMatrix) {
    let matrixStack = [];
    let colors;
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.3, 0.3, 1.0]);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-1.2, -0.1, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1.0, 0.7, 1.0]);
    colors = hexToColorArray("#50b033");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [1.1, -0.05, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1.0, 0.7, 1.0]);
    colors = hexToColorArray("#286010");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [1.4, 1.0, 1.0]);
    colors = hexToColorArray("#42972a");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}

function drawClouds(mMatrix) {
    let matrixStack = [];

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.scale(mMatrix, [0.3, 0.3, 1.0]);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.3, -0.1, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1.8, 1, 1.0]);
    let colors = hexToColorArray("#9c9c9cff");
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [1.5, -0.35, 0.0]);
    mMatrix = mat4.scale(mMatrix, [1.2, 0.75, 1.0]);
    colors = hexToColorArray("#ffffff"); 
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);

    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [3, -0.35, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.9, 0.5, 1.0]);
    colors = hexToColorArray("#cccccc"); 
    circle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    return mMatrix;
}


let mMatrix = mat4.create();
mat4.identity(mMatrix);

function drawScene(){
    if (!canvas) alert("Canvas not initialised");
    /** @type {[number, number, number, number]} */
    let colors = hexToColorArray("#ffffff"); 

    let matrixStack = [];

    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(...colors);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    moon_off_set -= 0.3;
    windmill1_off_set += 0.8;
    windmill2_off_set += 0.85;
    if (boatIncreases) boat_off_set += 0.003;
    else boat_off_set -= 0.003;
    if (boat_off_set > 0.6) boatIncreases = false;
    if (boat_off_set < -0.6) boatIncreases = true;

    if (boat2Increases) boat_off_set2 += 0.003;
    else boat_off_set2 -= 0.003;
    if (boat_off_set2 > 0.8) boat2Increases = false;
    if (boat_off_set2 < -0.8) boat2Increases = true;

    // drawing from most depth to least
    // The Night Sky
    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#000000");
    mMatrix = mat4.translate(mMatrix, [0.0, 1.0, 0.0]);
    mMatrix = mat4.scale(mMatrix, [2.0, 2.0, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    // The Moon
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.73, 0.8, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.2, 0.2, 1.0]);
    drawMoon(mMatrix, moon_off_set);
    mMatrix = popMatrix(matrixStack);
    // The Clouds
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.8, 0.55, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.4, 0.4, 1.0]);
    drawClouds(mMatrix);
    mMatrix = popMatrix(matrixStack);
    // The Stars
    const timeSec = performance.now() / 500;
    const twinkle = 0.9 + 0.2 * Math.sin(timeSec * 4.0); 
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.37, 0.8, 1.0]);
    mMatrix = mat4.scale(mMatrix, [0.08, 0.08, 1.0]);
    drawStar(mMatrix, twinkle);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.55, 0.93, 1.0]);
    mMatrix = mat4.scale(mMatrix, [0.04, 0.04, 1.0]);
    drawStar(mMatrix, twinkle);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.2, 0.5, 1.0]);
    mMatrix = mat4.scale(mMatrix, [0.03, 0.03, 1.0]);
    drawStar(mMatrix, twinkle);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.13, 0.6, 1.0]);
    mMatrix = mat4.scale(mMatrix, [0.05, 0.05, 1.0]);
    drawStar(mMatrix, twinkle);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.27, 0.7, 1.0]);
    mMatrix = mat4.scale(mMatrix, [0.04, 0.04, 1.0]);
    drawStar(mMatrix, twinkle);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.0, 0.1, 0.0]);
    // The Mountains
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.7, -0.1, 0.0]);
    drawMountain(mMatrix);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0, -0.03, 0.0]);
    drawMountain(mMatrix);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.8, -0.15, 0.0]);
    drawMountain(mMatrix);
    mMatrix = popMatrix(matrixStack);
    // The Land
    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#68e28a");
    mMatrix = mat4.translate(mMatrix, [0.0, -1.15, 0.0]);
    mMatrix = mat4.scale(mMatrix, [2.0, 2.0, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    // The Pathway
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.4, -1.05, 0.0]);
    mMatrix = mat4.rotate(mMatrix, degToRad(45), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [2.0, 2.0, 1.0]);
    colors = hexToColorArray("#78b148");
    triangle.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    // The River
    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#2a63f5");
    mMatrix = mat4.translate(mMatrix, [0.0, -0.33, 0.0]);
    mMatrix = mat4.scale(mMatrix, [2.0, 0.25, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#ffffff");
    mMatrix = mat4.translate(mMatrix, [0, -0.26, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.6, 0.005, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#ffffff");
    mMatrix = mat4.translate(mMatrix, [-0.7, -0.35, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.4, 0.005, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    colors = hexToColorArray("#ffffff");
    mMatrix = mat4.translate(mMatrix, [0.6, -0.42, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.5, 0.005, 1.0]);
    square.draw(mMatrix, colors);
    mMatrix = popMatrix(matrixStack);
    // The Trees
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.8, 0.1, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.37, 0.37, 1.0]);
    drawTree(mMatrix, 0.7);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.55, 0.16, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.45, 0.45, 1.0]);
    drawTree(mMatrix);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.3, 0.13, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.4, 0.4, 1.0]);
    drawTree(mMatrix, 0.6);
    mMatrix = popMatrix(matrixStack);
    // The Boats
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [boat_off_set2, -0.17, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.17, 0.17, 1.0]);
    drawBoat(mMatrix, "#742ba7");
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [boat_off_set, -0.2, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.24, 0.24, 1.0]);
    drawBoat(mMatrix, "#ff0000");
    mMatrix = popMatrix(matrixStack);
    // The Windmill
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.5, -0.15, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.40, 0.40, 1.0]);
    drawWindmill(mMatrix, windmill1_off_set);
    mMatrix = popMatrix(matrixStack);
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [0.65, -0.15, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.55, 0.55, 1.0]);
    drawWindmill(mMatrix, windmill2_off_set);
    mMatrix = popMatrix(matrixStack);
    // bushes in front of windmill
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [1.0, -0.73, 0.0]);
    //mMatrix = mat4.rotate(mMatrix, degToRad(180), [0, 0, 1]);
    mMatrix = mat4.scale(mMatrix, [0.35, 0.35, 1.0]);
    drawBushes(mMatrix);
    mMatrix = popMatrix(matrixStack);
    // bushes behind the house
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.87, -0.75, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.2, 0.2, 1.0]);
    drawBushes(mMatrix);
    mMatrix = popMatrix(matrixStack);
    // bushes behind the house
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.28, -0.75, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.22, 0.22, 1.0]);
    drawBushes(mMatrix);
    mMatrix = popMatrix(matrixStack);
    // The house
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.6, -0.7, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.29, 0.29, 1.0]);
    drawHouse(mMatrix);
    mMatrix = popMatrix(matrixStack);
    // The Car
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.5, -0.93, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.25, 0.29, 1.0]);
    drawCar(mMatrix);
    mMatrix = popMatrix(matrixStack);
    mMatrix = popMatrix(matrixStack);
    // bushes below the car
    pushMatrix(matrixStack, mMatrix);
    mMatrix = mat4.translate(mMatrix, [-0.19, -1.06, 0.0]);
    mMatrix = mat4.scale(mMatrix, [0.5, 0.5, 1.0]);
    drawBushes(mMatrix);
    mMatrix = popMatrix(matrixStack);
}

let animate = function () {
    if (animation) {
    window.cancelAnimationFrame(animation);
    }
    drawScene();
    animation = window.requestAnimationFrame(animate);
};

function changeFillType(fillType) {
    circle = new Circle(
    uMMatrixLocation,
    aPositionLocation,
    uColorLocation,
    60,
    fillType
    );
    triangle = new Triangle(
    uMMatrixLocation,
    aPositionLocation,
    uColorLocation,
    fillType
    );
    square = new Square(
    uMMatrixLocation,
    aPositionLocation,
    uColorLocation,
    fillType
    );
    animate();
}

function webGLStart() {
    canvas = document.getElementById("canva");
    initGL(canvas); // initialises gl
    fill_type = {
    point: gl.POINTS,
    line: gl.LINE_LOOP,
    fill: gl.TRIANGLES,
    };

    let shaderProgram = initShaders(vertexShaderCode, fragmentShaderCode);
    if (!shaderProgram) alert("shaders program didn't compile correctly");

    aPositionLocation = gl.getAttribLocation(shaderProgram, "aPosition");
    uMMatrixLocation = gl.getUniformLocation(shaderProgram, "uMMatrix");
    uColorLocation = gl.getUniformLocation(shaderProgram, "uColor");
    console.log("Got Uniform Locations in shaderProgram");

    gl.enableVertexAttribArray(aPositionLocation);
    console.log("Enabled Vertex Array from aPositionLocation");

    changeFillType("fill"); 
}