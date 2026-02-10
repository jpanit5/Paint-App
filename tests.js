const TEST_MODE = true;

let __t = {
  suiteStack: [],
  total: 0,
  passed: 0,
  failed: 0,
};

function testSuite(name, fn) {
  __t.suiteStack.push(name);
  try { fn(); } finally { __t.suiteStack.pop(); }
}

function testCase(name, fn) {
  const suite = __t.suiteStack.join(" > ");
  const fullName = suite ? `${suite} > ${name}` : name;
  __t.total++;

  try {
    fn();
    __t.passed++;
    console.log(`PASS: ${fullName}`);
  } catch (err) {
    __t.failed++;
    console.error(`FAIL: ${fullName}\n   ${err.message}`);
  }
}

function expect(actual) {
  return {
    toBe(expected) {
      if (actual !== expected) throw new Error(`Expected ${expected} but got ${actual}`);
    },
    toEqual(expected) {
      const a = JSON.stringify(actual);
      const e = JSON.stringify(expected);
      if (a !== e) throw new Error(`Expected ${e} but got ${a}`);
    }
  };
}

function testSummary() {
  console.log(`\nTest Summary: Total: ${__t.total} | Passed: ${__t.passed} | Failed: ${__t.failed}\n`);
}

function runTests() {
  console.log("--- STARTING MINI RUNNER ---");

  testSuite("clamp function", () => {
    testCase("keeps a value in range", () => {
      expect(clamp(5, 1, 10)).toBe(5);
    });
    testCase("bumps up to min", () => {
      expect(clamp(-3, 1, 10)).toBe(1);
    });
    testCase("brings down to max", () => {
      expect(clamp(999, 1, 10)).toBe(10);
    });
  });

  testSuite("brush state updates", () => {
    testCase("changes color (Red)", () => {
      const s1 = makeInitialState();
      const s2 = setBrushColor(s1, [255, 0, 0]);
      expect(s2.brushColor).toEqual([255, 0, 0]);
    });

    testCase("changes color (Blue)", () => {
      const s1 = makeInitialState();
      const s2 = setBrushColor(s1, [0, 0, 255]);
      expect(s2.brushColor).toEqual([0, 0, 255]);
    });

    testCase("does not mutate original state", () => {
      const s1 = makeInitialState();
      setBrushColor(s1, [255, 0, 0]);
      expect(s1.brushColor).toEqual([0, 0, 0]);
    });

    testCase("increases brush size", () => {
      const s1 = makeInitialState();
      const s2 = changeBrushSize(s1, +CONFIG.brushStep);
      expect(s2.brushSize).toBe(25);
    });

    testCase("clamps brush size to max", () => {
      const s1 = { brushColor: [0, 0, 0], brushSize: 79 };
      const s2 = changeBrushSize(s1, +100);
      expect(s2.brushSize).toBe(CONFIG.brushMax);
    });
  });

  testSuite("protected area", () => {
    testCase("blocks painting above boundary (small brush)", () => {
      expect(isPaintAllowed(69, 60, 20)).toBe(false);
    });

    testCase("allows painting at boundary (small brush)", () => {
      expect(isPaintAllowed(70, 60, 20)).toBe(true);
    });

    testCase("moves boundary down for bigger brush", () => {
      expect(isPaintAllowed(79, 60, 40)).toBe(false);
      expect(isPaintAllowed(80, 60, 40)).toBe(true);
    });

    testCase("adjusts for huge brush size (max)", () => {
      const bigBrush = 80;
      const base = 60;
      const boundary = base + (bigBrush / 2); // 100
      expect(isPaintAllowed(99, base, bigBrush)).toBe(false);
      expect(isPaintAllowed(100, base, bigBrush)).toBe(true);
    });
  });

  testSuite("buttons layout + hit testing", () => {
    const specs = [
      { id: "black", type: "color", value: [0, 0, 0] },
      { id: "red", type: "color", value: [255, 0, 0] },
      { id: "blue", type: "color", value: [0, 0, 255] }
    ];
    const layout = { padding: 10, y: 10, buttonW: 30, buttonH: 30, gap: 5 };
    const buttons = buildButtons(specs, layout);

    testCase("creates one button per spec", () => {
      expect(buttons.length).toBe(3);
    });

    testCase("spaces buttons horizontally", () => {
      expect(buttons[0].x).toBe(10);
      expect(buttons[1].x).toBe(10 + 30 + 5);
      expect(buttons[2].x).toBe(10 + 30 + 5 + 30 + 5);
    });

    testCase("detects a click inside a button", () => {
      const hit = buttonAtPoint(buttons, 15, 15);
      expect(hit.id).toBe("black");
    });
    
    testCase("detects click on new blue button", () => {
       const blueBtn = buttons[2];
       const midX = blueBtn.x + 15;
       const midY = blueBtn.y + 15;
       const hit = buttonAtPoint(buttons, midX, midY);
       expect(hit.id).toBe("blue");
    });

    testCase("returns null when clicking empty space", () => {
      const hit = buttonAtPoint(buttons, 999, 999);
      expect(hit).toBe(null);
    });
  });

  // NEW STEP 6 TESTS
  testSuite("click handling logic", () => {
    const baseH = 60;
    const layout = { padding: 10, y: 10, buttonW: 30, buttonH: 30, gap: 5 };
    const specs = [
      { id: "red", type: "color", value: [255, 0, 0] },
      { id: "bigger", type: "size", delta: +10 },
      // Student Requirement: Eraser and Size Down
      { id: "smaller", type: "size", delta: -10 },
      { id: "eraser", type: "color", value: [255, 255, 255] }
    ];
    const buttons = buildButtons(specs, layout);

    testCase("clicking color button updates state + UI mode", () => {
      const s1 = makeInitialState();
      // Click the first button (Red)
      const s2 = handleMousePressedLogic(s1, buttons, 15, 15, baseH);
      expect(s2.brushColor).toEqual([255, 0, 0]);
      expect(s2.dragMode).toBe("ui");
    });

    testCase("clicking size button updates state + UI mode", () => {
      const s1 = makeInitialState();
      // Click the second button (Bigger)
      const btn = buttons[1]; 
      const s2 = handleMousePressedLogic(s1, buttons, btn.x + 5, btn.y + 5, baseH);
      expect(s2.brushSize).toBe(30);
      expect(s2.dragMode).toBe("ui");
    });

    testCase("clicking canvas below boundary sets paint mode", () => {
      const s1 = makeInitialState();
      // Calculate a safe Y position below the boundary
      const safeY = getProtectedHeight(baseH, s1.brushSize) + 5; 
      const s2 = handleMousePressedLogic(s1, buttons, 300, safeY, baseH);
      expect(s2.dragMode).toBe("paint");
    });

    testCase("clicking canvas boundary too high sets none mode", () => {
      const s1 = makeInitialState();
      // Y position inside the "danger zone" (the brush would hit the UI)
      const dangerY = getProtectedHeight(baseH, s1.brushSize) - 5; 
      const s2 = handleMousePressedLogic(s1, buttons, 300, dangerY, baseH);
      expect(s2.dragMode).toBe("none");
    });
    
    // Student Requirements Tests
    testCase("Student: clicking Eraser sets color to white", () => {
       const s1 = makeInitialState();
       const btn = buttons[3]; // Eraser is index 3
       const s2 = handleMousePressedLogic(s1, buttons, btn.x + 5, btn.y + 5, baseH);
       expect(s2.brushColor).toEqual([255, 255, 255]);
    });

    testCase("Student: clicking Smaller decreases size", () => {
       const s1 = makeInitialState(); // default 20
       const btn = buttons[2]; // Smaller is index 2 (-10)
       const s2 = handleMousePressedLogic(s1, buttons, btn.x + 5, btn.y + 5, baseH);
       expect(s2.brushSize).toBe(10);
    });
  });
}