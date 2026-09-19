---
name: Tactile Bio-Telemetry
colors:
  surface: '#effcff'
  surface-dim: '#c4dfe5'
  surface-bright: '#effcff'
  surface-container-lowest: '#ffffff'
  surface-container-low: '#def8ff'
  surface-container: '#d8f3f9'
  surface-container-high: '#d2edf3'
  surface-container-highest: '#cde7ee'
  on-surface: '#051f24'
  on-surface-variant: '#3f4947'
  inverse-surface: '#1c3439'
  inverse-on-surface: '#dbf5fc'
  outline: '#707977'
  outline-variant: '#bfc8c6'
  surface-tint: '#2b6862'
  primary: '#003c38'
  on-primary: '#ffffff'
  primary-container: '#12544f'
  on-primary-container: '#8bc6c0'
  inverse-primary: '#96d2cb'
  secondary: '#026c4a'
  on-secondary: '#ffffff'
  secondary-container: '#9bf1c6'
  on-secondary-container: '#0d704e'
  tertiary: '#0e3d1e'
  on-tertiary: '#ffffff'
  tertiary-container: '#285433'
  on-tertiary-container: '#96c79d'
  error: '#ba1a1a'
  on-error: '#ffffff'
  error-container: '#ffdad6'
  on-error-container: '#93000a'
  primary-fixed: '#b1eee7'
  primary-fixed-dim: '#96d2cb'
  on-primary-fixed: '#00201e'
  on-primary-fixed-variant: '#0a504b'
  secondary-fixed: '#9df4c9'
  secondary-fixed-dim: '#82d8ae'
  on-secondary-fixed: '#002114'
  on-secondary-fixed-variant: '#005237'
  tertiary-fixed: '#bdefc3'
  tertiary-fixed-dim: '#a1d2a8'
  on-tertiary-fixed: '#00210b'
  on-tertiary-fixed-variant: '#23502f'
  background: '#effcff'
  on-background: '#051f24'
  surface-variant: '#cde7ee'
typography:
  headline-xl:
    fontFamily: Inter
    fontSize: 36px
    fontWeight: '700'
    lineHeight: 44px
    letterSpacing: -0.02em
  headline-xl-mobile:
    fontFamily: Inter
    fontSize: 28px
    fontWeight: '700'
    lineHeight: 36px
    letterSpacing: -0.01em
  headline-lg:
    fontFamily: Inter
    fontSize: 24px
    fontWeight: '600'
    lineHeight: 32px
    letterSpacing: -0.015em
  headline-md:
    fontFamily: Inter
    fontSize: 20px
    fontWeight: '600'
    lineHeight: 28px
  body-lg:
    fontFamily: Inter
    fontSize: 16px
    fontWeight: '400'
    lineHeight: 24px
  body-md:
    fontFamily: Inter
    fontSize: 14px
    fontWeight: '400'
    lineHeight: 20px
  body-sm:
    fontFamily: Inter
    fontSize: 12px
    fontWeight: '400'
    lineHeight: 16px
  label-telemetry-lg:
    fontFamily: JetBrains Mono
    fontSize: 28px
    fontWeight: '600'
    lineHeight: 34px
    letterSpacing: -0.03em
  label-telemetry-md:
    fontFamily: JetBrains Mono
    fontSize: 16px
    fontWeight: '500'
    lineHeight: 22px
    letterSpacing: -0.02em
  label-telemetry-sm:
    fontFamily: JetBrains Mono
    fontSize: 12px
    fontWeight: '500'
    lineHeight: 16px
    letterSpacing: 0.04em
  label-tactile:
    fontFamily: Inter
    fontSize: 11px
    fontWeight: '700'
    lineHeight: 14px
    letterSpacing: 0.06em
rounded:
  sm: 0.25rem
  DEFAULT: 0.5rem
  md: 0.75rem
  lg: 1rem
  xl: 1.5rem
  full: 9999px
spacing:
  gutter-xs: 0.25rem
  gutter-sm: 0.5rem
  gutter-md: 1rem
  gutter-lg: 1.5rem
  gutter-xl: 2rem
  pad-bezel-sm: 0.75rem
  pad-bezel-md: 1.25rem
  pad-bezel-lg: 2rem
  margin-page: 1.5rem
---

## Brand & Style

This design system establishes a high-precision, clinical-tactile aesthetic engineered specifically for field triage, disaster response telemetry, and autonomic health monitoring. The interface combines soft skeuomorphic and extruded neumorphic behaviors with modern clinical clarity—rendering control consoles, sensor telemetry decks, and physiological readouts with realistic tactile weight, embossed dials, debossed telemetry wells, and distinct physical state toggles.

The target audience encompasses emergency field responders, tactical paramedics, search-and-rescue coordinators, and telemetry supervisors operating under high-stress, variable-lighting environments. The design conveys infallible mechanical dependability, operational calm, immediate legibility, and high-fidelity sensory feedback without making non-validated medical claims. Surfaces feel physically molded, tactile, and responsive to interaction.

## Colors

The system uses a focused clinical palette drawn directly from deep botanical and petrol hues, backed by sculpted, low-glare surgical neutral tones:

- **Primary (`#12544f` - Deep Dark Cyan):** Serves as the primary operational hue, high-priority interactive element accents, frame headers, and key telemetry indicators.
- **Secondary (`#2a835f` - Rich Medical Teal):** Denotes stable system health, active autonomic feedback states, connected sensor nodes, and operational confirmations.
- **Tertiary (`#8bbb92` - Vibrant Sage):** Applied to telemetry line graphs, secondary status indicators, subtle surface highlights, and illuminated active switch glyphs.
- **Neutral Deep Base (`#092328` - Deep Petrol Navy):** Forms the foundational text color, high-contrast numeric displays, tactile switch recesses, and dark display monitors.

### Functional Neutrals & Tactile Substrates
- **Canvas Substrate (`#f4f7f6`):** Soft off-white, anti-glare tactile backdrop preventing eye fatigue in disaster field consoles.
- **Plate / Extruded White (`#ffffff`):** Foreground raised cards, control buttons, and tactile knob faces.
- **Trough / Debossed Wells (`#e6edea`):** Recessed telemetry wells, switch troughs, and inset chart monitors.

### Triage & Physiological Alert Accents
- **Normal:** `#2a835f` with soft sage ambient halo.
- **Elevated:** `#d97706` (amber alert tone) with warm tactile inner glow.
- **Acute:** `#dc2626` (crimson warning tone) with emergency pulse highlight.
- **Offline / Standby:** `#64748b` (muted slate gray).

## Typography

Typography balances clinical legibility with real-time numeric instrumentation:

- **Structural & Body Type (Inter):** Deployed across all descriptive text, operational section titles, interface labels, and interactive button caps. High x-height and clear apertures ensure uninterrupted readability in high-vibration mobile scenarios.
- **Data & Telemetry Type (JetBrains Mono):** Utilized exclusively for physiological indicators, autonomic rate counts (SpO2, HRV, respiration, kinetic shock vectors), timestamps, and telemetry coordinate fields. Tabular figures are enforced across all telemetry components to eliminate numerical layout jitter during live sensor streaming.
- **Tactile Micro-Labels:** Rendered in uppercase with subtle letter spacing (`0.06em`) and a high-contrast ink tone (`#092328`) paired with light debossed text reflections on light surfaces.

## Layout & Spacing

The interface employs a responsive multi-panel fluid grid modeled after physical equipment racks and flight-deck clinical monitors:

- **Grid Architecture:** 12-column adaptive fluid layout with a base 8pt rhythmic interval (0.5rem = 8px). Panels occupy fixed aspect modules (3-column, 4-column, 6-column, or full-width sweeps) with generous 1.25rem (20px) inter-panel spacing to preserve individual tactile extrusion boundaries.
- **Extrusion Clearances:** Tactile cards require an outer clear zone of at least 12px (`0.75rem`) to accommodate soft directional drop shadows and highlight diffusions without overlapping adjoining card elevations.
- **Breakpoints:**
  - **Mobile (<768px):** Single-column stacked triage sequence. Extruded margins compress to `1rem`; telemetry cards span 100% width with consolidated inner gutters.
  - **Tablet (768px–1024px):** 6-column split console. Critical autonomic vital graphs occupy top priority quadrants; secondary device telemetry docks below.
  - **Desktop / Command Console (>1024px):** Full 12-column tactical dashboard with fixed telemetry sidebar controls and multi-channel kinetic wave arrays.

## Elevation & Depth

Tactile skeuomorphism and neumorphic depth are achieved through dual directional lighting (simulated from 135° top-left):

- **Extruded Card / Surface Level 1 (Resting Raised Element):**
  - Highlight: `-6px -6px 14px rgba(255, 255, 255, 0.95)`
  - Shadow: `6px 6px 16px rgba(9, 35, 40, 0.08), 2px 2px 5px rgba(9, 35, 40, 0.04)`
  - Bevel: `1px solid rgba(255, 255, 255, 0.8)` with an inner soft gradient border.
- **Tactile Button Level 2 (High Push Button):**
  - Resting: `-4px -4px 10px rgba(255, 255, 255, 1), 5px 5px 12px rgba(9, 35, 40, 0.12)`
  - Hover: `-5px -5px 14px rgba(255, 255, 255, 1), 7px 7px 16px rgba(9, 35, 40, 0.15)`
  - Active (Depressed / Inset): `inset 3px 3px 6px rgba(9, 35, 40, 0.16), inset -3px -3px 6px rgba(255, 255, 255, 0.8)`
- **Debossed Telemetry Wells & Input Tracks (Carved Receptors):**
  - Well Depth: `inset 3px 3px 7px rgba(9, 35, 40, 0.09), inset -2px -2px 5px rgba(255, 255, 255, 0.9)`
  - Surface Fill: `#e6edea` transitioning smoothly into `#f4f7f6`.
- **Illuminated Edge Rim (Emergency / Acute Focus):**
  - Integrated dual shadow complemented by an inner LED glow ring: `inset 0 0 0 1.5px #dc2626, 0 0 12px rgba(220, 38, 38, 0.25)`.

## Shapes

The design uses balanced, radiused geometries (Level 2) that echo milled composite resin and injection-molded surgical hardware:

- **Standard UI Cards & Containers:** Radiused at `1rem` (`rounded-lg`), producing soft organic edges that absorb ambient light realistically.
- **Tactile Buttons & Interactive Controls:** Set at `0.75rem` to `1rem` to preserve substantial finger contact targets (minimum 44x44px hit-box).
- **Triage Badges & Toggle Switches:** Built with full continuous-pill geometry (`rounded-full` / 9999px radius) to emulate physical snap switches and pilot indicator capsules.
- **Telemetry Gauge Insets:** Cylindrical and circular cut-outs featuring seamless circular radii (`rounded-full`) within square structural wells.

## Components

### 1. Tactile Push Buttons & Emergency Triggers
- **Standard Action Button:** Extruded `#ffffff` pill or squircle. Crisp `#092328` typography. Features top-left specular highlight and dual bottom-right petrol drop shadow. Transitions instantly on `:active` into an inset debossed state with a subtle 0.5px vertical downshift.
- **Primary Tactical Action (`#12544f`):** Dense dark teal fill with extruded deep-tone shadows (`0 8px 18px rgba(18, 84, 79, 0.35)`), bright inner top rim (`inset 0 1px 1px rgba(255, 255, 255, 0.3)`), and high-contrast white label text.

### 2. Physical Switch Toggles
- **Track (Housing):** Carved debossed channel in `#e6edea` with distinct inner shadow (`inset 2px 2px 5px rgba(9, 35, 40, 0.15)`).
- **Thumb (Actuator):** Circular extruded `#ffffff` physical knob with radial micro-texture, raised dual shadows, and a center jewel LED indicator that turns `#8bbb92` when connected/active.

### 3. Triage Status Pill Badges
- **Normal Class:** Extruded soft capsule, `#eef6f1` background, `#2a835f` text, and an illuminated miniature emerald jewel pilot lamp (`#2a835f` with `0 0 6px #8bbb92`).
- **Elevated Class:** Amber-tinted embossed badge (`#fffbeb`), `#b45309` text, amber jewel indicator.
- **Acute Class:** High-tactile crimson pill (`#fef2f2`), `#dc2626` text, pulsing red LED beacon.
- **Offline Class:** Debossed neutral badge (`#e6edea`), `#64748b` text, extinguished dark lens.

### 4. Physiological Telemetry Cards & Sensor Panels
- **Structure:** Dual-shadow extruded base plate in `#ffffff`. Top header displays channel name in uppercase JetBrains Mono (`label-telemetry-sm`).
- **Metric Well:** The physiological value (BPM, SpO2, Kinetic Acceleration) sits within an inset debossed sub-well (`#f0f4f2`), emphasizing the separation between physical enclosure and sensor reading.

### 5. Input Fields & Calibration Sliders
- **Field Insets:** Molded rectangular troughs (`#e6edea`) with soft inner shadows. Focus state introduces a crisp `1.5px` border in `#12544f` with a subtle teal glow.
- **Rotary & Linear Sliders:** Physical slider heads modeled as ribbed thumb knobs with cast shadows running along a routed metal-like guide track.

### 6. Autonomic Kinetic Waveform Monitors
- **Screen Window:** Inset bezel with subtle internal curvature reflection along the top border. Displays dark petrol or clean high-contrast graph sweeps rendered using `#2a835f` and `#8bbb92` with zero blur, optimized for 60fps telemetry streaming.