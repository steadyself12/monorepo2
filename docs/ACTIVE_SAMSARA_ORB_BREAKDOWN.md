# SteadySelf Orb - Code Annotations Guide

This document provides detailed annotations showing where each key feature of the SteadySelf orb is implemented in `/imports/SamsaraVoiceInput.tsx`.

---

## 🎨 **THE 4-COLOR PALETTE**

The orb uses a carefully chosen 4-color palette designed for calming visual experience:

- **#F3B200** - Gold/Amber
- **#792E99** - Deep Purple
- **#A38DF2** - Lavender (REPLACEABLE COLOR)
- **#49A3FF** - Bright Blue

### Where to Find Color Definitions:

#### **1. Main Orb Gradients (Lines ~1930-1980)**

```tsx
// Main gradient for outer circle - blends all 4 colors
<linearGradient id="paint0_linear_1_84" ...>
  <stop offset="0%" stopColor="#F3B200" />      // Gold at top
  <stop offset="50%" stopColor="#792E99" />     // Deep purple mid
  <stop offset="100%" stopColor="#49A3FF" />    // Blue at bottom
</linearGradient>

// Secondary gradient layers
<linearGradient id="paint1_linear_1_84" ...>
  <stop offset="0%" stopColor="#49A3FF" />
  <stop offset="100%" stopColor="#792E99" />
</linearGradient>

<radialGradient id="paint2_linear_1_84" ...>
  <stop offset="0%" stopColor="#A38DF2" />      // LAVENDER (replaceable)
  <stop offset="100%" stopColor="#792E99" />
</radialGradient>
```

#### **2. Connection Bridge Gradients (Lines ~2003-2022)**

```tsx
// Bridge gradient 1 - connects blobs to center
<radialGradient id="bridgeGradient1" ...>
  <stop offset="0%" stopColor="#49A3FF" />
  <stop offset="60%" stopColor="#A38DF2" />     // LAVENDER (replaceable)
  <stop offset="100%" stopColor="#792E99" />
</radialGradient>
```

#### **3. Central Node Gradient (Lines ~2035-2071)**

```tsx
<radialGradient id="centralGradient" ...>
  <stop offset="0%" stopColor="#49A3FF" />
  <stop offset="70%" stopColor="#A38DF2" />     // LAVENDER (replaceable)
  <stop offset="100%" stopColor="#792E99" />
</radialGradient>
```

#### **4. LED Tube Stroke Gradients (Lines ~2074-2090)**

```tsx
// Soft glowing edges with purple tones
<linearGradient id="ledStroke1" ...>
  <stop offset="50%" stopColor="#B59AE3" />     // Derived from palette
  <stop offset="100%" stopColor="#A38DF2" />    // LAVENDER (replaceable)
</linearGradient>
```

### **🔄 How to Replace #A38DF2 (Lavender)**

Search for **`#A38DF2`** in the file and replace with your new color. It appears in:

- `paint2_linear_1_84` (line ~1980)
- `bridgeGradient1`, `bridgeGradient2`, `bridgeGradient3` (lines ~2006, 2013, 2020)
- `centralGradient` (line ~2061)
- `ledStroke1`, `ledStroke3` (lines ~2077, 2089)

---

## 💓 **PULSATION ANIMATION**

The orb gently pulses between 94% and 106% scale over a 3.5-second cycle, **only when `isListening` is true**.

### Location: Lines ~1363-1382

```tsx
// PULSATION CONFIGURATION
const animationProps = isListening
  ? {
      scale: [0.94, 1.06, 0.94], // ← 94% minimum, 106% maximum
      opacity: [1, 0.95, 1],
    }
  : {
      scale: 1, // ← No animation when not listening
      opacity: 1,
    };

const transitionProps = isListening
  ? {
      duration: 3.5, // ← 3.5-second cycle
      repeat: Infinity,
      ease: "easeInOut", // ← Gentle easing for calming effect
      times: [0, 0.5, 1],
    }
  : {
      duration: 0.3,
    };
```

### Applied to All Circles: Lines ~1401-1433

```tsx
// Main outer circle
<motion.circle
  animate={animationProps}      // ← Pulsation applied here
  transition={transitionProps}
  ...
/>

// Blurred glow layer
<motion.circle
  animate={animationProps}      // ← Synchronized pulsation
  transition={transitionProps}
  ...
/>

// Inner circle layer
<motion.circle
  animate={animationProps}      // ← All layers pulse together
  transition={transitionProps}
  ...
/>
```

---

## 📏 **ORB SIZING: BASE SCALE 1.405**

The orb is scaled to achieve ~163px minimum and ~184px maximum dimensions during pulsation.

### Location: Lines ~1385-1386

```tsx
// Container: 353px × 353px
<div className="absolute left-1/2 -translate-x-1/2 w-[353px] h-[353px] top-[240px]">
  {/* BASE SCALE: 1.405 */}
  {/* This scale factor creates the target orb dimensions: */}
  {/* - Minimum: ~163px (when pulsation is at 94%) */}
  {/* - Maximum: ~184px (when pulsation is at 106%) */}
  <div style={{ transform: "scale(1.405)" }}>
    <svg viewBox="-200 -200 955 955">{/* Orb content */}</svg>
  </div>
</div>
```

**Calculation:**

- SVG circle radius: `166.5`
- Base scale: `1.405`
- Pulsation min: `0.94`
- Pulsation max: `1.06`
- Final size range: `166.5 × 1.405 × [0.94, 1.06] ≈ [163px, 184px]`

---

## ✨ **GRAIN TEXTURE**

The scattered, organic grain texture is created using noise filters and animated for smooth flow.

### Grain Animation State (Lines ~654-657)

```tsx
// GRAIN TEXTURE ANIMATION STATE
// grainScale: animates from 0 (hidden) to 115-125 (breathing range)
// grainSeed: continuously changes to create flowing grain movement
const grainScale = useMotionValue(0);
const grainSeed = useMotionValue(9140);
```

### Grain Fade-In & Breathing (Lines ~1158-1173)

```tsx
useEffect(() => {
  if (isListening) {
    // GENTLE GRAIN FADE-IN (1.2 seconds)
    // Smooth appearance to avoid overstimulation
    const fadeInControls = animate(grainScale, 120, {
      duration: 1.2,
      ease: [0.4, 0.0, 0.2, 1],
      onComplete: () => {
        // GRAIN BREATHING ANIMATION (3.5 second cycle)
        // Gentle pulsing between 115-125 creates calming effect
        breathingControlsRef.current = animate(grainScale, [115, 125, 115], {
          duration: 3.5,              // ← Matches orb pulsation
          repeat: Infinity,
          ease: [0.4, 0.0, 0.2, 1],
          times: [0, 0.5, 1],
        });
      }
    });
```

### Grain Seed Flow Animation (Lines ~1175-1190)

```tsx
// GRAIN SEED ANIMATION (Smooth 60fps Flow)
// Creates the scattered, organic grain appearance
// 24 units/second for silky, elegant grain flow
let lastTime = performance.now();

const animateGrain = (currentTime: number) => {
  const deltaTime = currentTime - lastTime;
  lastTime = currentTime;

  // Smooth, flowing grain movement
  grainSeed.set(grainSeed.get() + (deltaTime / 1000) * 24);

  animationFrameRef.current = requestAnimationFrame(animateGrain);
};

animationFrameRef.current = requestAnimationFrame(animateGrain);
```

### Grain Texture Filter Definition (Lines ~2136-2178)

```tsx
{/* Grain texture - scattered organic appearance */}
<filter id="grainTexture" ...>
  <feTurbulence
    type="fractalNoise"
    baseFrequency="0.65"          // ← Controls grain size/density
    numOctaves="4"
    seed={grainSeed}              // ← Animated seed for flow
  />
  <feColorMatrix
    type="saturate"
    values="0"                    // ← Grayscale grain
  />
  <feComponentTransfer>
    <feFuncA type="discrete" tableValues="0 0 0 1 1" />  // ← Scattered effect
  </feComponentTransfer>
  <feGaussianBlur stdDeviation="0.3" />  // ← Soft grain edges
</filter>
```

### Grain Applied to Orb (Lines ~1400-1410)

```tsx
{/* Main orb circle with grain filter */}
<g filter="url(#filter0_dfg_1_84)" id="Ellipse 173">
  <motion.circle
    fill="url(#paint0_linear_1_84)"
    {/* filter0_dfg_1_84 includes grainTexture */}
  />
</g>
```

---

## 🌫️ **LAYER BLUR EFFECTS**

Multiple blur layers create depth and soft visual appearance.

### Filter Definitions (Lines ~1870-2130)

```tsx
{/* MAIN ORB BLUR - Combines drop shadow, grain, and blur */}
<filter id="filter0_dfg_1_84" ...>
  {/* Drop shadow for depth */}
  <feGaussianBlur in="SourceAlpha" stdDeviation="20.25" result="effect1_dropShadow" />
  <feOffset dy="4" />
  <feComposite in2="hardAlpha" operator="out" />
  <feColorMatrix values="0 0 0 0 0.478431 0 0 0 0 0.639216 0 0 0 0 1 0 0 0 0.35 0" />

  {/* Layer blur for soft edges */}
  <feGaussianBlur in="SourceGraphic" stdDeviation="8.5" result="effect2_foregroundBlur" />

  {/* Grain texture overlay */}
  <feImage href="#grainPattern" result="grain" />
  <feBlend mode="overlay" in="effect2_foregroundBlur" in2="grain" />
</filter>

{/* GLOW LAYER BLUR - Softer, more diffused */}
<filter id="filter1_f_1_84" ...>
  <feGaussianBlur in="SourceGraphic" stdDeviation="35.5" />
</filter>

{/* EXTENDED GLOW - Reaches bottom of screen */}
<filter id="filter_extended_glow" ...>
  <feGaussianBlur in="SourceGraphic" stdDeviation="50" />
</filter>
```

### Blob Smoothing Filters (Lines ~2093-2134)

```tsx
{/* Enhanced smokey filter for organic blobs */}
<filter id="blobSmoothing" ...>
  {/* Layer 1: Deep shadow base */}
  <feGaussianBlur stdDeviation="15" />

  {/* Layer 2: Mid-tone blur */}
  <feGaussianBlur stdDeviation="8" />

  {/* Layer 3: Edge definition */}
  <feGaussianBlur stdDeviation="3" />

  {/* Layer 4: Sharp details */}
  <feGaussianBlur stdDeviation="1.5" />
</filter>

{/* Distance-based softening */}
<filter id="midSoftening" ...>
  <feGaussianBlur stdDeviation="6" />
</filter>

<filter id="edgeSoftening" ...>
  <feGaussianBlur stdDeviation="10" />
</filter>
```

---

## 🔊 **ISLISTENING CONDITION**

The `isListening` boolean controls all orb animations and visual effects.

### Pulsation (Lines ~1363-1382)

```tsx
const animationProps = isListening
  ? { scale: [0.94, 1.06, 0.94], opacity: [1, 0.95, 1] }
  : { scale: 1, opacity: 1 }; // ← No animation when false
```

### Grain Texture (Lines ~1158-1361)

```tsx
useEffect(() => {
  if (isListening) {
    // Start grain animation
    animate(grainScale, 120, { ... });
  } else {
    // Fade out grain
    animate(grainScale, 0, { duration: 0.8 });
  }
}, [isListening]);
```

### Blob Opacity (Lines ~1472, 1491, 1510, etc.)

```tsx
// Blobs only visible when listening
<CirculatingBlob
  opacity={isListening ? 0.44 : 0}  // ← Hidden when not listening
  ...
/>
```

---

## 🕊️ **GENTLE, CALMING ANIMATIONS**

Every animation is designed to avoid overstimulation.

### Key Animation Principles:

#### **1. Gentle Easing Functions**

```tsx
ease: [0.4, 0.0, 0.2, 1]; // ← Cubic-bezier for smooth motion
ease: "easeInOut"; // ← No abrupt changes
```

#### **2. Slow, Smooth Durations**

```tsx
duration: 3.5; // ← Pulsation cycle (matches breathing)
duration: 1.2; // ← Grain fade-in
duration: 2.5; // ← Gradient fade-in
```

#### **3. Reduced Motion Support** (Lines ~1207-1210)

```tsx
if (prefersReducedMotion.current) {
  // Minimal motion for accessibility
  setWaveOffsets((prev) =>
    prev.map((offset, i) => offset + (deltaTime / 1000) * 0.3),
  );
  setAudioIntensity(0.7); // Static moderate intensity
}
```

#### **4. Smooth Fade Transitions**

```tsx
// Grain fades in over 1.2s
animate(grainScale, 120, { duration: 1.2, ease: [0.4, 0.0, 0.2, 1] });

// Gradient fades in over 2.5s
const fadeInProgress = Math.min(1, elapsedTime / 2.5);
setGradientOpacity(fadeInProgress);
```

#### **5. Gentle Intensity Variations** (Lines ~1217-1262)

```tsx
// Subtle, smooth intensity variation (base breathing)
intensityPhase += dt * 0.4;
const baseIntensity = 0.75 + Math.sin(intensityPhase) * 0.15; // ± 15%

// Pitch peaks with elegant ease-out
const riseTime = 0.2; // Quick rise
const fallTime = 1.5; // Slow, gentle fall
```

---

## 📁 **FILE STRUCTURE OVERVIEW**

```
/imports/SamsaraVoiceInput.tsx
├── Lines 5-277:    CirculatingBridge component (tendril connections)
├── Lines 281-651:  CirculatingBlob component (smoke-like shapes)
├── Lines 653-1361: Group112 main component
│   ├── 654-657:    Grain texture state
│   ├── 659-706:    Animation state (waves, drift, choreography)
│   ├── 719-1026:   Blob shape generators (organic paths)
│   ├── 1158-1361:  Main animation effect (isListening)
│   └── 1363-1382:  Pulsation configuration
├── Lines 1384-1870: JSX rendering (orb structure)
│   ├── 1385-1386:  Container & base scale (1.405)
│   ├── 1401-1433:  Main circle layers
│   ├── 1450-1870:  Blob elements (only visible when listening)
└── Lines 1870-2300: SVG definitions (gradients, filters)
    ├── 1930-1980:  Main orb gradients (4-color palette)
    ├── 2003-2022:  Bridge gradients (#A38DF2 replaceable)
    ├── 2035-2071:  Central node gradient
    ├── 2074-2090:  LED stroke gradients
    ├── 2093-2134:  Smokey blur filters
    └── 2136-2178:  Grain texture filter
```

---

## 🎯 **QUICK REFERENCE**

| Feature                | Location           | Key Values                                 |
| ---------------------- | ------------------ | ------------------------------------------ |
| **Pulsation Min**      | Line 1365          | `0.94` (94%)                               |
| **Pulsation Max**      | Line 1365          | `1.06` (106%)                              |
| **Pulsation Duration** | Line 1375          | `3.5` seconds                              |
| **Base Scale**         | Line 1386          | `1.405`                                    |
| **Target Size Min**    | Calculated         | `~163px`                                   |
| **Target Size Max**    | Calculated         | `~184px`                                   |
| **Grain Fade-In**      | Line 1161          | `1.2` seconds                              |
| **Grain Breathing**    | Line 1166          | `115-125` scale                            |
| **Grain Flow Speed**   | Line 1185          | `24` units/sec                             |
| **4-Color Palette**    | Lines 1930-1980    | `#F3B200`, `#792E99`, `#A38DF2`, `#49A3FF` |
| **Replaceable Color**  | Multiple locations | `#A38DF2` (search & replace)               |

---

## 🔍 **SEARCH TERMS FOR KEY FEATURES**

Use these search terms to quickly find specific features in the code:

- **Pulsation**: `scale: [0.94, 1.06, 0.94]` or `duration: 3.5`
- **Base Scale**: `scale(1.405)`
- **Color Palette**: `#F3B200`, `#792E99`, `#A38DF2`, `#49A3FF`
- **Replaceable Color**: `#A38DF2`
- **Grain Texture**: `grainScale`, `grainSeed`, `feTurbulence`
- **Layer Blur**: `filter0_dfg_1_84`, `feGaussianBlur`
- **isListening Condition**: `isListening ?`

---

**End of Annotations Guide**
