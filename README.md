# Gas Leak Simulation - FPS Kitchen Environment

A Three.js-based first-person simulation system for modeling gas leaks in a kitchen environment with interactive ventilation controls.

## Features

- **FPS Controls**: WASD movement, mouse look, pointer lock
- **Interactive Objects**: Gas source, door, window, and fan with toggle states
- **Gas Particle System**: Real-time particle simulation with BufferGeometry
- **Environmental Effects**: Ventilation affects gas dissipation and particle behavior
- **Visual Feedback**: Dynamic gas level indicator and particle effects

## Setup

1. **Local Server**: Due to CORS policies, run a local HTTP server:

```bash
# Python 3
python -m http.server 8000

# Python 2
python -m SimpleHTTPServer 8000

# Node.js (if you have http-server)
npx http-server

# Or use any other local server
```

2. **Open Browser**: Navigate to `http://localhost:8000`

## Controls

- **Mouse**: Look around
- **WASD**: Move
- **E**: Interact with objects
- **ESC**: Exit pointer lock
- **Click**: Lock pointer for FPS control

## Object Interaction

Look at any interactive object and press **E** to toggle:

- **Gas Source** (Red Box): Turn gas ON/OFF
- **Door** (Brown Panel): Open/Close
- **Window** (Blue Panel): Open/Close  
- **Fan** (Gray Cylinder): Turn ON/OFF

## Gas Simulation Mechanics

### Gas Level (0-100)
- **Gas ON**: Increases gas level
- **Gas OFF**: Gradually decreases
- **Door/Window Open**: Accelerates dissipation
- **Fan ON**: Strong dissipation with directional airflow

### Particle Behavior
- Emitted from gas source position
- Random diffusion and natural drift
- Affected by ventilation (upward drift when open)
- Fan creates directional force toward fan position
- Particles reset when leaving bounds

### Visual Feedback
- **Gas Indicator**: Top-right color gradient (Green → Yellow → Red)
- **Particle Opacity**: Scales with gas level
- **Fog Effect**: Activates at high gas levels (>70%)
- **Interaction Hints**: Context-sensitive prompts

## Integration with Kitchen Assets

The system is designed to work with manually imported kitchen models. Replace the placeholder objects:

```javascript
// After loading your kitchen model, assign objects:
simulation.gasSource = yourGasPipeOrStoveObject;
simulation.door = yourDoorObject;
simulation.window = yourWindowObject;
simulation.fan = yourFanObject;

// Update userData for each object:
simulation.gasSource.userData = { type: 'gasSource', isOn: false, interactable: true };
simulation.door.userData = { type: 'door', isOpen: false, interactable: true };
// etc.
```

## Performance Features

- **BufferGeometry**: Efficient particle rendering
- **Particle Pooling**: Fixed-size particle array (1000 particles)
- **Optimized Updates**: Only active particles processed
- **Smooth Animation**: 60 FPS target with requestAnimationFrame

## File Structure

```
gas_leak/
├── index.html          # Main HTML file with UI
├── js/
│   └── main.js         # Three.js simulation logic
└── README.md           # This file
```

## Technical Implementation

- **Three.js r136**: Core 3D engine
- **PointerLockControls**: FPS camera control
- **Raycasting**: Object interaction detection
- **BufferGeometry**: Particle system optimization
- **Modular Design**: Easy asset integration
