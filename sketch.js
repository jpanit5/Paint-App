let app;

function clamp(n, min, max) {
  if (n < min) return min;
  if (n > max) return max;
  return n;
}

const CONFIG = {
  brushMin: 4,
  brushMax: 80,
  brushStep: 5,
  topBarBaseH: 110
};

function makeInitialState() {
  return {
    brushColor: [0, 0, 0],
    brushSize: 20,
    dragMode: "none"
  };
}

function setBrushColor(state, rgb) {
  return { ...state, brushColor: rgb };
}

function changeBrushSize(state, delta) {
  const nextSize = clamp(state.brushSize + delta, CONFIG.brushMin, CONFIG.brushMax);
  return { ...state, brushSize: nextSize };
}

function getProtectedHeight(baseH, brushSize) {
  return baseH + brushSize / 2;
}

function isPaintAllowed(mouseY, baseH, brushSize) {
  return mouseY >= getProtectedHeight(baseH, brushSize);
}

function buildButtons(specs, layout) {
  let x = layout.padding;
  const buttons = [];

  for (const spec of specs) {
    buttons.push({
      ...spec,
      x,
      y: layout.y,
      w: layout.buttonW,
      h: layout.buttonH,
    });
    x += layout.buttonW + layout.gap;
  }
  return buttons;
}

function pointInRect(px, py, rect) {
  return (
    px >= rect.x && px <= rect.x + rect.w &&
    py >= rect.y && py <= rect.y + rect.h
  );
}

function buttonAtPoint(buttons, px, py) {
  for (const b of buttons) {
    if (pointInRect(px, py, b)) return b;
  }
  return null;
}



function applyButton(state, button) {
  if (button.type === "color") return setBrushColor(state, button.value);
  if (button.type === "size") return changeBrushSize(state, button.delta);
  return state;
}

function handleMousePressedLogic(state, buttons, x, y, baseH) {
  // 1. Check if a button was clicked
  const hit = buttonAtPoint(buttons, x, y);
  if (hit) {
    const next = applyButton(state, hit);
    return { ...next, dragMode: "ui" }; // Locked to UI mode
  }

  // 2. Check if we are safely inside the canvas
  if (isPaintAllowed(y, baseH, state.brushSize)) {
    return { ...state, dragMode: "paint" }; // Safe to paint
  }

  // 3. Clicked in the gray area but missed a button
  return { ...state, dragMode: "none" };
}

// ------------------------

function setup() {
  if (typeof TEST_MODE !== 'undefined' && TEST_MODE) {
    noCanvas();
    runTests();
    testSummary();
    noLoop();
    return; 
  }

  let cnv = createCanvas(600, 600);
  cnv.parent('canvas-container');
  app = new DrawingApp();
}

function draw() {
  if (app) app.run();
}

class Swatch {
  constructor(colorStr, x, y, size) {
    this.color = colorStr;
    this.x = x;
    this.y = y;
    this.size = size;
  }

  display() {
    fill(this.color);
    stroke(0);
    strokeWeight(1);
    rect(this.x, this.y, this.size, this.size);
  }

  isClicked() {
    return (mouseX > this.x && mouseX < this.x + this.size &&
            mouseY > this.y && mouseY < this.y + this.size);
  }
}

class Palette {
  constructor(startX, startY, appRef) {
    this.appRef = appRef;
    this.swatches = [];
    let colorsArray = ['white', 'red', 'blue', 'green', 'black'];
    let gap = 35; 

    for (let i = 0; i < colorsArray.length; i++) {
      this.swatches.push(new Swatch(colorsArray[i], startX + i * gap, startY, 30));
    }
    
    this.selectedColor = 'black';
  }

  display() {
    fill("gray");
    stroke(0);
    strokeWeight(1);
    rect(10, 10, width - 20, 90); 

    noStroke();
    fill(0);
    textSize(12);
    text("Colors", 30, 35);

    for (let s of this.swatches) {
      s.display();
    }
  }

  checkSelection() {
    if (mouseIsPressed) {
      for (let s of this.swatches) {
        if (s.isClicked()) {
          this.selectedColor = s.color;
          this.appRef.isErasing = false; 
        }
      }
    }
    return this.selectedColor;
  }
}

class Toolbar {
  constructor(appRef) {
    this.appRef = appRef;

    this.slider = createSlider(10, 100, 20);
    this.slider.parent('canvas-container');
    this.slider.position(220, 50); 
    this.slider.style('width', '80px');

    this.selector = createSelect();
    this.selector.parent('canvas-container');
    this.selector.position(320, 50); 
    this.selector.option('Circle');
    this.selector.option('Square');
    this.selector.option('Line');
    this.selector.selected('Circle');
    this.selector.style('width', '70px');

    this.eraserBtn = createButton('Eraser');
    this.eraserBtn.parent('canvas-container');
    this.eraserBtn.position(410, 50);
    this.eraserBtn.mousePressed(() => appRef.toggleEraser());

    this.clearBtn = createButton('Clear');
    this.clearBtn.parent('canvas-container');
    this.clearBtn.position(480, 50);
    this.clearBtn.mousePressed(() => appRef.clearCanvas());
  }

  displayLabels() {
    fill(0);
    noStroke();
    textSize(12);
    
    text("Size", 220, 35);
    text("Shape", 320, 35);
    
    if(this.appRef.isErasing) {
         fill('red');
         textStyle(BOLD);
         text("ON", 410, 35);
         textStyle(NORMAL);
    }
  }

  getBrushSize() { return this.slider.value(); }
  getShape() { return this.selector.value(); }
}

class DrawingApp {
  constructor() {
    this.palette = new Palette(30, 50, this);
    this.toolbar = new Toolbar(this);
    
    this.drawArea = { x: 10, y: 110, w: width - 20, h: height - 120 };
    this.isErasing = false; 

    background('#999999');
    this.clearCanvas();
  }

  run() {
    this.drawUI();
    this.handleDrawing();
  }

  toggleEraser() {
    this.isErasing = !this.isErasing;
  }

  drawUI() {
    fill('#999999');
    noStroke();


    rect(0, 0, width, this.drawArea.y); 
    rect(0, this.drawArea.y + this.drawArea.h, width, height);
    rect(0, 0, this.drawArea.x, height);
    rect(this.drawArea.x + this.drawArea.w, 0, width, height);

    this.palette.display();
    this.toolbar.displayLabels();
    
    noFill();
    stroke(0);
    strokeWeight(2);
    rect(this.drawArea.x, this.drawArea.y, this.drawArea.w, this.drawArea.h);
  }

  isInBounds(x, y) {
    return (
      x >= this.drawArea.x && 
      x <= (this.drawArea.x + this.drawArea.w) &&
      y >= this.drawArea.y && 
      y <= (this.drawArea.y + this.drawArea.h)
    );
  }

  handleDrawing() {
    let currentColor = this.palette.checkSelection();
    let size = this.toolbar.getBrushSize();
    let shape = this.toolbar.getShape();
    
    if (mouseIsPressed && this.isInBounds(mouseX, mouseY)) {
      
      if (this.isErasing) {
        if (shape === 'Line') {
            stroke(255); 
            strokeWeight(size);
            if (this.isInBounds(pmouseX, pmouseY)) {
                line(pmouseX, pmouseY, mouseX, mouseY);
            }
        } else {
            fill(255);   
            noStroke();  
            if (shape === 'Square') {
                rectMode(CENTER);
                rect(mouseX, mouseY, size, size);
                rectMode(CORNER);
            } else {
                ellipse(mouseX, mouseY, size, size);
            }
        }
      } 
      else {
        if (shape === 'Line') {
            stroke(currentColor);
            strokeWeight(size);
            noFill();
            if (this.isInBounds(pmouseX, pmouseY)) {
                line(pmouseX, pmouseY, mouseX, mouseY);
            }
        } else if (shape === 'Square') {
            fill(currentColor);
            stroke("black");
            strokeWeight(2);
            rectMode(CENTER);
            rect(mouseX, mouseY, size, size);
            rectMode(CORNER); 
        } else {
            fill(currentColor);
            stroke("black");
            strokeWeight(2);
            ellipse(mouseX, mouseY, size, size);
        }
      }
    }
  }

  clearCanvas() {
    background('#999999');
    fill(255);
    noStroke();
    rect(this.drawArea.x, this.drawArea.y, this.drawArea.w, this.drawArea.h);
    this.isErasing = false;
  }
}