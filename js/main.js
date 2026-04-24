import * as THREE from 'three';
import { PointerLockControls } from 'three/examples/jsm/controls/PointerLockControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';

class GasSimulation {
    constructor() {
        this.scene = null;
        this.camera = null;
        this.renderer = null;
        this.controls = null;
        
        // Interaction system
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2();
        this.interactableObjects = [];
        
        // Object placeholders (to be assigned after kitchen asset loading)
        this.gasSource = null;
        this.door = null;
        this.window = null;
        this.gasDetector = null;
        // Fan is removed for room-based setup
        
        // Collision boundaries
        this.roomBounds = null;
        
        // Gas system
        this.gasLevel = 0; // Start with no gas
        this.gasSourceActive = true; // Gas source starts active when scenario begins
        this.particles = null;
        this.particleCount = 5000;
        this.particlePositions = null;
        this.particleVelocities = null;
        this.activeParticles = 0;
        
        // Alarm system
        this.alarmSound = null;
        this.alarmPlaying = false;
        this.lastAlarmLevel = 0;
        
        // Movement
        this.moveForward = false;
        this.moveBackward = false;
        this.moveLeft = false;
        this.moveRight = false;
        this.velocity = new THREE.Vector3();
        
        this.gameStarted = false;
        this.init();
    }
    
    init() {
        this.setupScene();
        this.setupLighting();
        this.setupControls();
        this.setupInteractionSystem();
        this.loadKitchenModel();
        this.createGasParticleSystem();
        this.setupEventListeners();
        this.setupStartScreen();
        this.setupGasControlButton();
        this.setupAlarmSound();
        // Don't start animation until user clicks start button
        if (this.gameStarted) {
            this.animate();
        }
    }
    
    setupScene() {
        // Scene
        this.scene = new THREE.Scene();
        this.scene.background = new THREE.Color(0x87CEEB);
        this.scene.fog = new THREE.Fog(0x87CEEB, 10, 100);
        
        // Camera
        this.camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
        this.camera.position.set(0, 1.6, 5);
        
        // Renderer
        this.renderer = new THREE.WebGLRenderer({ 
            canvas: document.getElementById('canvas'),
            antialias: true 
        });
        this.renderer.setSize(window.innerWidth, window.innerHeight);
        this.renderer.shadowMap.enabled = true;
        this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
        
        // Floor
        const floorGeometry = new THREE.PlaneGeometry(50, 50);
        const floorMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x808080,
            roughness: 0.8,
            metalness: 0.2
        });
        const floor = new THREE.Mesh(floorGeometry, floorMaterial);
        floor.rotation.x = -Math.PI / 2;
        floor.receiveShadow = true;
        this.scene.add(floor);
    }
    
        
    setupLighting() {
        // Moderate ambient light for comfortable lighting
        const ambientLight = new THREE.AmbientLight(0xffffff, 0.8);
        this.scene.add(ambientLight);
        
        // Balanced directional light (sun)
        const directionalLight = new THREE.DirectionalLight(0xffffff, 0.9);
        directionalLight.position.set(10, 12, 5);
        directionalLight.castShadow = true;
        directionalLight.shadow.mapSize.width = 2048;
        directionalLight.shadow.mapSize.height = 2048;
        directionalLight.shadow.camera.near = 0.5;
        directionalLight.shadow.camera.far = 50;
        directionalLight.shadow.camera.left = -20;
        directionalLight.shadow.camera.right = 20;
        directionalLight.shadow.camera.top = 20;
        directionalLight.shadow.camera.bottom = -20;
        this.scene.add(directionalLight);
        
        // Main kitchen light
        const kitchenLight1 = new THREE.PointLight(0xFFE4B5, 0.6, 15);
        kitchenLight1.position.set(0, 6, 0);
        this.scene.add(kitchenLight1);
        
        // Additional warm light (reduced)
        const kitchenLight2 = new THREE.PointLight(0xFFDDAA, 0.4, 12);
        kitchenLight2.position.set(-5, 5, -5);
        this.scene.add(kitchenLight2);
        
        // Cool light for balance (reduced)
        const kitchenLight3 = new THREE.PointLight(0xCCDDFF, 0.3, 12);
        kitchenLight3.position.set(5, 5, 5);
        this.scene.add(kitchenLight3);
    }
    
    setupControls() {
        this.controls = new PointerLockControls(this.camera, this.renderer.domElement);
        
        const canvas = this.renderer.domElement;
        
        canvas.addEventListener('click', () => {
            this.controls.lock();
        });
        
        this.controls.addEventListener('lock', () => {
            document.getElementById('info').style.display = 'none';
        });
        
        this.controls.addEventListener('unlock', () => {
            document.getElementById('info').style.display = 'block';
        });
    }
    
    setupInteractionSystem() {
        // Raycasting for object interaction
        this.raycaster = new THREE.Raycaster();
        this.mouse = new THREE.Vector2(0, 0); // Center of screen
    }
    
    loadKitchenModel() {
        const loader = new GLTFLoader();
        loader.load(
            'assets/Cozy Kitchen.glb',
            (gltf) => {
                const room = gltf.scene;
                
                // Scale and position the room as a single space
                room.scale.set(22, 12, 20); // Keep original scale
                room.position.set(0, 8, 0); // Center the room
                
                // Enable shadows for all meshes in the room
                room.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                        
                        // Make materials more responsive to lighting
                        if (child.material) {
                            child.material.needsUpdate = true;
                        }
                    }
                });
                
                this.scene.add(room);
                
                // Find and tag only the gas source in the room
                this.tagRoomObjects(room);
                
                // Position player in the center of the room
                this.positionPlayerInRoom(room);
                
                // Create room boundaries (walls and ceiling)
                this.createRoomBoundaries(room);
                
                // Create particle system after gas source is available
                this.createGasParticleSystem();
                
                console.log('Room loaded successfully');
            },
            (progress) => {
                console.log('Loading progress:', (progress.loaded / progress.total * 100) + '%');
            },
            (error) => {
                console.error('Error loading room model:', error);
                // Fallback to placeholders if loading fails
                this.createGasSourcePlaceholder();
                // Create particle system after fallback
                this.createGasParticleSystem();
            }
        );
    }
    
    tagRoomObjects(room) {
        // Find only gas source in the room
        let foundGasSource = null;
        
        // Search for gas source by common names
        room.traverse((child) => {
            const name = child.name.toLowerCase();
            
            // Gas source (stove, cooktop, gas pipe, etc.)
            if (name.includes('stove') || name.includes('cooktop') || name.includes('gas') || name.includes('range')) {
                foundGasSource = child;
                child.userData = { 
                    type: 'gasSource', 
                    isOn: true,
                    interactable: true
                };
                this.interactableObjects.push(child);
            }
        });
        
        // Assign found gas source or create fallback placeholder
        this.gasSource = foundGasSource || this.createGasSourcePlaceholder();
        
        console.log('Tagged objects:', {
            gasSource: !!foundGasSource,
            gasSourceName: foundGasSource ? foundGasSource.name : 'placeholder'
        });
    }
    
    positionPlayerInRoom(room) {
        // Calculate room bounds to position player in center
        const box = new THREE.Box3().setFromObject(room);
        const center = box.getCenter(new THREE.Vector3());
        
        // Position player at room center, with y-axis set to 10
        this.camera.position.set(center.x, 10, center.z);
        
        console.log('Player positioned at room center:', center);
    }
    
    createRoomBoundaries(room) {
        // Calculate kitchen asset boundaries
        const box = new THREE.Box3().setFromObject(room);
        const min = box.min;
        const max = box.max;
        
        // Create wall material
        const wallMaterial = new THREE.MeshStandardMaterial({ 
            color: 0xCDC6A8,
            roughness: 0.9,
            metalness: 0.1
        });
        
        // Create ceiling material
        const ceilingMaterial = new THREE.MeshStandardMaterial({ 
            color: 0xFFFFFF,
            roughness: 0.8,
            metalness: 0.1
        });
        
        // Wall in front of player (negative Z direction) with door
        const frontWall = new THREE.Mesh(
            new THREE.PlaneGeometry(max.x - min.x + 20, 30),
            wallMaterial
        );
        frontWall.position.set(min.x + (max.x - min.x) / 2, 7.5, min.z);
        frontWall.receiveShadow = true;
        this.scene.add(frontWall);
        
        // Load white wooden door GLB model
        this.loadDoorModel(min.x + (max.x - min.x) / 2, 11.5, min.z + 0.1);
        
        // Wall to the left of player (negative X direction) with window
        const leftWall = new THREE.Mesh(
            new THREE.PlaneGeometry(max.z - min.z + 20, 30),
            wallMaterial
        );
        leftWall.position.set(min.x - 0, 7.5, min.z + (max.z - min.z) / 2);
        leftWall.rotation.y = Math.PI / 2;
        leftWall.receiveShadow = true;
        this.scene.add(leftWall);
        
        // Load window GLB model
        this.loadWindowModel(min.x + 0.1, 14, min.z + (max.z - min.z) / 2);
        
        // Ceiling starting from asset top
        const ceiling = new THREE.Mesh(
            new THREE.PlaneGeometry(max.x - min.x + 40, max.z - min.z + 40),
            ceilingMaterial
        );
        ceiling.position.set(min.x + (max.x - min.x) / 2, max.y + 5, min.z + (max.z - min.z) / 2);
        ceiling.rotation.x = Math.PI / 2;
        ceiling.receiveShadow = true;
        this.scene.add(ceiling);
        
        // Add ceiling light
        const ceilingLight = new THREE.PointLight(0xFFFFFF, 1.0, 30);
        ceilingLight.position.set(
            min.x + (max.x - min.x) / 2,
            max.y + 3,
            min.z + (max.z - min.z) / 2
        );
        ceilingLight.castShadow = true;
        this.scene.add(ceilingLight);
        
        // Additional ceiling lights (reduced intensity)
        const ceilingLight2 = new THREE.PointLight(0xFFE4B5, 0.6, 20);
        ceilingLight2.position.set(
            min.x + (max.x - min.x) / 4,
            max.y + 2,
            min.z + (max.z - min.z) / 4
        );
        this.scene.add(ceilingLight2);
        
        const ceilingLight3 = new THREE.PointLight(0xFFE4B5, 0.6, 20);
        ceilingLight3.position.set(
            min.x + (max.x - min.x) * 3/4,
            max.y + 2,
            min.z + (max.z - min.z) * 3/4
        );
        this.scene.add(ceilingLight3);
        
        // Create and add gas detector at ceiling center
        const detector = this.createGasDetector();
        detector.position.set(
            min.x + (max.x - min.x) / 2,
            max.y + 4.8, // Just below ceiling
            min.z + (max.z - min.z) / 2
        );
        detector.rotation.x = Math.PI / 2; // Rotate 90 degrees to lay flat on ceiling
        this.scene.add(detector);
        
        // Store room boundaries for collision detection
        this.roomBounds = {
            minX: min.x - 10,
            maxX: max.x + 10,
            minZ: min.z - 10,
            maxZ: max.z + 10,
            minY: 0,
            maxY: max.y + 5
        };
        
        console.log('Room boundaries created:', {
            assetBounds: { min, max },
            frontWall: frontWall.position,
            leftWall: leftWall.position,
            ceiling: ceiling.position,
            ceilingLight: ceilingLight.position,
            detector: detector.position,
            collisionBounds: this.roomBounds
        });
    }
    
    loadDoorModel(x, y, z) {
        const loader = new GLTFLoader();
        loader.load(
            'assets/door.glb',
            (gltf) => {
                const doorGroup = gltf.scene;
                doorGroup.position.set(x, y, z);
                doorGroup.scale.set(20, 20, 20);
                
                let leftDoor = null;
                let rightDoor = null;
                
                // Find left and right doors in the model
                const doorMeshes = [];
                doorGroup.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                        doorMeshes.push(child);
                        console.log('Found door mesh:', child.name, 'position:', child.position);
                        
                        // Identify doors by their position or name
                        if (child.name.toLowerCase().includes('left') || child.position.x < 0) {
                            leftDoor = child;
                            console.log('Identified as left door:', child.name);
                        } else if (child.name.toLowerCase().includes('right') || child.position.x >= 0) {
                            rightDoor = child;
                            console.log('Identified as right door:', child.name);
                        }
                    }
                });
                
                // If no specific doors found, use position-based detection
                if (!leftDoor && !rightDoor && doorMeshes.length >= 2) {
                    // Sort by X position
                    doorMeshes.sort((a, b) => a.position.x - b.position.x);
                    leftDoor = doorMeshes[0]; // Most negative X (left)
                    rightDoor = doorMeshes[doorMeshes.length - 1]; // Most positive X (right)
                    console.log('Using position-based detection');
                }
                
                // Set initial state: show right door, hide left door
                if (leftDoor) {
                    leftDoor.visible = false;
                    console.log('Hiding left door:', leftDoor.name);
                }
                if (rightDoor) {
                    rightDoor.visible = true;
                    console.log('Showing right door:', rightDoor.name);
                }
                
                // If only one door found, make it the right door by default
                if (!rightDoor && leftDoor) {
                    rightDoor = leftDoor;
                    leftDoor = null;
                    console.log('Single door detected, using as right door');
                }
                
                // Set up interaction data
                doorGroup.userData = { 
                    type: 'door', 
                    isOpen: false,
                    interactable: true,
                    originalPosition: doorGroup.position.clone(),
                    originalRotation: doorGroup.rotation.clone(),
                    leftDoor: leftDoor,
                    rightDoor: rightDoor
                };
                
                this.door = doorGroup;
                this.scene.add(doorGroup);
                this.interactableObjects.push(doorGroup);
                
                console.log('Door model loaded successfully:', {
                    leftDoor: !!leftDoor,
                    rightDoor: !!rightDoor
                });
            },
            (progress) => {
                console.log('Door loading progress:', (progress.loaded / progress.total * 100) + '%');
            },
            (error) => {
                console.error('Error loading door model:', error);
                // Fallback to basic door
                this.createBasicDoor(x, y, z);
            }
        );
    }
    
    loadWindowModel(x, y, z) {
        const loader = new GLTFLoader();
        loader.load(
            'assets/window.glb',
            (gltf) => {
                const window = gltf.scene;
                window.position.set(-20.2, 4, -10);
                window.scale.set(0.18, 0.18, 0.18);
                
                // Enable shadows for all meshes in the window
                window.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                    }
                });
                
                // Set up interaction data
                window.userData = { 
                    type: 'window', 
                    isOpen: false,
                    interactable: true,
                    originalPosition: window.position.clone(),
                    originalRotation: window.rotation.clone()
                };
                
                this.window = window;
                this.scene.add(window);
                this.interactableObjects.push(window);
                
                console.log('Window model loaded successfully');
            },
            (progress) => {
                console.log('Window loading progress:', (progress.loaded / progress.total * 100) + '%');
            },
            (error) => {
                console.error('Error loading window model:', error);
                // Fallback to basic window
                this.createBasicWindow(x, y, z);
            }
        );
    }
    
    createBasicDoor(x, y, z) {
        // Fallback door if GLB loading fails
        const doorGeometry = new THREE.BoxGeometry(8, 15, 0.2);
        const doorMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x8B4513,
            roughness: 0.8,
            metalness: 0.1
        });
        this.door = new THREE.Mesh(doorGeometry, doorMaterial);
        this.door.position.set(x, y, z);
        this.door.userData = { 
            type: 'door', 
            isOpen: false,
            interactable: true,
            originalPosition: this.door.position.clone(),
            originalRotation: this.door.rotation.clone()
        };
        this.scene.add(this.door);
        this.interactableObjects.push(this.door);
    }
    
    createBasicWindow(x, y, z) {
        // Fallback window if GLB loading fails
        const windowGeometry = new THREE.BoxGeometry(0.2, 4, 5);
        const windowMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x87CEEB,
            transparent: true,
            opacity: 0.6,
            roughness: 0.1,
            metalness: 0.9
        });
        this.window = new THREE.Mesh(windowGeometry, windowMaterial);
        this.window.position.set(x, y, z);
        this.window.userData = { 
            type: 'window', 
            isOpen: false,
            interactable: true,
            originalPosition: this.window.position.clone(),
            originalRotation: this.window.rotation.clone()
        };
        this.scene.add(this.window);
        this.interactableObjects.push(this.window);
    }
    
    createGasSourcePlaceholder() {
        // Create invisible gas source (no visual representation)
        const gasSource = new THREE.Object3D();
        gasSource.position.set(0, 0.5, -8);
        gasSource.name = 'gasSource_placeholder';
        gasSource.userData = { 
            type: 'gasSource', 
            isOn: true,
            interactable: true
        };
        this.scene.add(gasSource);
        this.interactableObjects.push(gasSource);
        return gasSource;
    }
    
    createGasDetector() {
        // Create detector main body
        const detectorGroup = new THREE.Group();
        
        // Main detector body (circular)
        const bodyGeometry = new THREE.CylinderGeometry(0.8, 0.8, 0.3, 16);
        const bodyMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x333333,
            roughness: 0.7,
            metalness: 0.3
        });
        const body = new THREE.Mesh(bodyGeometry, bodyMaterial);
        body.rotation.x = Math.PI / 2; // Rotate to lay flat
        detectorGroup.add(body);
        
        // Center sensor
        const sensorGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 8);
        const sensorMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x222222,
            roughness: 0.2,
            metalness: 0.8
        });
        const sensor = new THREE.Mesh(sensorGeometry, sensorMaterial);
        sensor.rotation.x = Math.PI / 2;
        sensor.position.z = 0.05;
        detectorGroup.add(sensor);
        
        // LED indicators (green, yellow, red)
        const ledPositions = [
            { x: -0.3, y: 0, color: 0x00ff00, name: 'green' },
            { x: 0, y: 0, color: 0xffff00, name: 'yellow' },
            { x: 0.3, y: 0, color: 0xff0000, name: 'red' }
        ];
        
        ledPositions.forEach(pos => {
            const ledGeometry = new THREE.CylinderGeometry(0.08, 0.08, 0.05, 8);
            const ledMaterial = new THREE.MeshStandardMaterial({ 
                color: pos.color,
                emissive: pos.color,
                emissiveIntensity: 0,
                roughness: 0.2,
                metalness: 0.8
            });
            const led = new THREE.Mesh(ledGeometry, ledMaterial);
            led.rotation.x = Math.PI / 2;
            led.position.set(pos.x, pos.y, 0.16);
            led.userData = { type: 'led', color: pos.color, name: pos.name };
            detectorGroup.add(led);
        });
        
        // Add small mounting screws
        const screwGeometry = new THREE.CylinderGeometry(0.05, 0.05, 0.1, 8);
        const screwMaterial = new THREE.MeshStandardMaterial({ 
            color: 0x888888,
            roughness: 0.5,
            metalness: 0.5
        });
        
        const screwPositions = [
            { x: 0.6, y: 0.6 },
            { x: -0.6, y: 0.6 },
            { x: 0.6, y: -0.6 },
            { x: -0.6, y: -0.6 }
        ];
        
        screwPositions.forEach(pos => {
            const screw = new THREE.Mesh(screwGeometry, screwMaterial);
            screw.position.set(pos.x, pos.y, 0.15);
            detectorGroup.add(screw);
        });
        
        // Store detector reference
        this.gasDetector = detectorGroup;
        this.gasDetector.userData = { 
            type: 'gasDetector',
            leds: detectorGroup.children.filter(child => child.userData.type === 'led')
        };
        
        return detectorGroup;
    }
    
        
    createGasParticleSystem() {
        const geometry = new THREE.BufferGeometry();
        this.particlePositions = new Float32Array(this.particleCount * 3);
        this.particleVelocities = new Float32Array(this.particleCount * 3);
        
        // Store fixed emission position (initial camera position + 0.5 for head)
        this.emissionPosition = this.camera.position.clone();
        this.emissionPosition.y += 0.5;
        
        for (let i = 0; i < this.particleCount * 3; i += 3) {
            this.particlePositions[i] = this.emissionPosition.x;
            this.particlePositions[i + 1] = this.emissionPosition.y;
            this.particlePositions[i + 2] = this.emissionPosition.z;
            
            this.particleVelocities[i] = (Math.random() - 0.5) * 0.02;
            this.particleVelocities[i + 1] = Math.random() * 0.02 + 0.01;
            this.particleVelocities[i + 2] = (Math.random() - 0.5) * 0.02;
        }
        
        geometry.setAttribute('position', new THREE.BufferAttribute(this.particlePositions, 3));
        
        const material = new THREE.PointsMaterial({
            color: 0x888888, // Gray color (less visible)
            size: 0.3, // Small size
            transparent: true,
            opacity: 0.3, // Low opacity
            blending: THREE.NormalBlending // Normal blending
        });
        
        this.particles = new THREE.Points(geometry, material);
        this.scene.add(this.particles);
        
        this.activeParticles = 0;
    }
    
    setupStartScreen() {
        const startButton = document.getElementById('startButton');
        const startScreen = document.getElementById('startScreen');
        
        startButton.addEventListener('click', () => {
            this.gameStarted = true;
            startScreen.style.display = 'none';
            this.animate();
        });
    }
    
    setupGasControlButton() {
        const gasButton = document.getElementById('gasControlButton');
        gasButton.addEventListener('click', () => {
            this.toggleGasSource();
        });
    }
    
    setupAlarmSound() {
        // Create alarm sound using Web Audio API
        this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
    }
    
    playAlarm(frequency = 800, duration = 200) {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.1, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + duration / 1000);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + duration / 1000);
    }
    
    toggleGasSource() {
        this.gasSourceActive = !this.gasSourceActive;
        const gasButton = document.getElementById('gasControlButton');
        
        if (this.gasSourceActive) {
            gasButton.textContent = 'Gaz Kaynağını Kapat';
            gasButton.classList.remove('gas-off');
        } else {
            gasButton.textContent = 'Gaz Kaynağını Aç';
            gasButton.classList.add('gas-off');
        }
        
        console.log('Gas source is now:', this.gasSourceActive ? 'ON' : 'OFF');
    }
    
    setupEventListeners() {
        // Keyboard events
        document.addEventListener('keydown', (event) => this.onKeyDown(event));
        document.addEventListener('keyup', (event) => this.onKeyUp(event));
        
        // Window resize
        window.addEventListener('resize', () => this.onWindowResize());
    }
    
    onKeyDown(event) {
        switch (event.code) {
            case 'KeyW': this.moveForward = true; break;
            case 'KeyS': this.moveBackward = true; break;
            case 'KeyA': this.moveLeft = true; break;
            case 'KeyD': this.moveRight = true; break;
            case 'KeyE': this.interact(); break;
        }
    }
    
    onKeyUp(event) {
        switch (event.code) {
            case 'KeyW': this.moveForward = false; break;
            case 'KeyS': this.moveBackward = false; break;
            case 'KeyA': this.moveLeft = false; break;
            case 'KeyD': this.moveRight = false; break;
        }
    }
    
    interact() {
        if (!this.controls.isLocked) return;
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.interactableObjects);
        
        if (intersects.length > 0) {
            const object = intersects[0].object;
            this.toggleObject(object);
        }
    }
    
    toggleObject(object) {
        const userData = object.userData;
        
        switch (userData.type) {
            case 'gasSource':
                userData.isOn = !userData.isOn;
                // Visual feedback for gas source
                if (object.material) {
                    if (userData.isOn) {
                        if (object.material.emissive !== undefined) {
                            object.material.emissiveIntensity = 0.5;
                        }
                        // Add glow effect
                        if (object.material.color) {
                            object.material.color.setHex(0xFF6666);
                        }
                    } else {
                        if (object.material.emissive !== undefined) {
                            object.material.emissiveIntensity = 0.2;
                        }
                        // Reset color
                        if (object.material.color) {
                            object.material.color.setHex(0xFF4444);
                        }
                    }
                    object.material.needsUpdate = true;
                }
                break;
                
            case 'door':
                userData.isOpen = !userData.isOpen;
                console.log('Door toggle:', userData.isOpen);
                console.log('Left door:', !!userData.leftDoor, 'Right door:', !!userData.rightDoor);
                
                // Handle dual-door system
                if (userData.leftDoor && userData.rightDoor) {
                    console.log('Using dual-door system');
                    if (userData.isOpen) {
                        // Open: show left door, hide right door
                        console.log('Opening door - showing left, hiding right');
                        userData.leftDoor.visible = true;
                        userData.rightDoor.visible = false;
                    } else {
                        // Closed: show right door, hide left door
                        console.log('Closing door - showing right, hiding left');
                        userData.leftDoor.visible = false;
                        userData.rightDoor.visible = true;
                    }
                } else {
                    console.log('Using fallback rotation system');
                    // Fallback to rotation for single door
                    if (userData.isOpen) {
                        // Animate door opening - rotate on Y axis
                        if (userData.originalRotation) {
                            object.rotation.y = userData.originalRotation.y + Math.PI / 2;
                        } else {
                            object.rotation.y += Math.PI / 2;
                        }
                    } else {
                        // Close door - return to original rotation
                        if (userData.originalRotation) {
                            object.rotation.copy(userData.originalRotation);
                        } else {
                            object.rotation.y = 0;
                        }
                    }
                }
                break;
                
            case 'window':
                userData.isOpen = !userData.isOpen;
                if (userData.isOpen) {
                    // Animate window opening - slide or rotate
                    if (userData.originalPosition) {
                        object.position.x = userData.originalPosition.x + 0.5;
                    } else {
                        object.position.x += 0.5;
                    }
                    // Make more transparent and blue when open
                    object.traverse((child) => {
                        if (child.material) {
                            console.log('Changing window material:', child.name, child.material);
                            child.material.transparent = true;
                            child.material.opacity = 0.8;
                            child.material.color = new THREE.Color(0x0066CC); // Bright blue
                            child.material.emissive = new THREE.Color(0x002244); // Add glow
                            child.material.emissiveIntensity = 0.3;
                            child.material.needsUpdate = true;
                        }
                    });
                } else {
                    // Close window
                    if (userData.originalPosition) {
                        object.position.copy(userData.originalPosition);
                    } else {
                        object.position.x -= 0.5;
                    }
                    // Reset opacity and color
                    object.traverse((child) => {
                        if (child.material) {
                            console.log('Resetting window material:', child.name);
                            child.material.transparent = true;
                            child.material.opacity = 0.6;
                            child.material.color = new THREE.Color(0x87CEEB); // Original sky blue
                            child.material.emissive = new THREE.Color(0x000000); // Remove glow
                            child.material.emissiveIntensity = 0;
                            child.material.needsUpdate = true;
                        }
                    });
                }
                break;
        }
        
        console.log(`Toggled ${userData.type}:`, userData);
    }
    
    updateGasSystem() {
        // Only increase gas level if gas source is active
        if (this.gasSourceActive) {
            this.gasLevel = Math.min(100, this.gasLevel + 0.08); // Slightly faster increase
        } else {
            // Slowly decrease gas level when source is off
            this.gasLevel = Math.max(0, this.gasLevel - 0.03);
        }
        
        // Environment effects from door and window
        const ventilationActive = (this.door && this.door.userData.isOpen) || (this.window && this.window.userData.isOpen);
        
        if (ventilationActive) {
            this.gasLevel = Math.max(0, this.gasLevel - 0.8);
        }
        
        // Update UI
        this.updateGasIndicator();
        
        // Update particles with continuous emission (no gas source dependency)
        this.updateParticles(ventilationActive, false);
        
        // Update fog and particle color
        this.updateFogAndColor();
    }
    
    updateParticles(ventilationActive, fanActive) {
        const positions = this.particles.geometry.attributes.position.array;
        const targetActiveCount = Math.floor((this.gasLevel / 100) * this.particleCount);
        
        // Emit new particles continuously based on gas level
        if (this.activeParticles < targetActiveCount) {
            for (let i = this.activeParticles; i < targetActiveCount && i < this.particleCount; i++) {
                const idx = i * 3;
                // Use room center as emission point
                positions[idx] = 5; // Room center X
                positions[idx + 1] = 0.5; // Floor level
                positions[idx + 2] = 0; // Room center Z
                
                // Upward velocity
                this.particleVelocities[idx] = (Math.random() - 0.5) * 0.01; // Less horizontal movement
                this.particleVelocities[idx + 1] = Math.random() * 0.03 + 0.02; // Strong upward movement
                this.particleVelocities[idx + 2] = (Math.random() - 0.5) * 0.01; // Less horizontal movement
            }
            this.activeParticles = targetActiveCount;
        }
        
        // Update particle positions and velocities
        for (let i = 0; i < this.activeParticles; i++) {
            const idx = i * 3;
            
            // Reset all particles to the same position
            positions[idx] = 0; // Room center X
            positions[idx + 1] = 0.5; // Floor level
            positions[idx + 2] = 0; // Room center Z
            
            // Apply velocity
            positions[idx] += this.particleVelocities[idx];
            positions[idx + 1] += this.particleVelocities[idx + 1];
            positions[idx + 2] += this.particleVelocities[idx + 2];
            
            // Upward bias for gas particles
            this.particleVelocities[idx] += (Math.random() - 0.5) * 0.0005; // Less horizontal diffusion
            this.particleVelocities[idx + 1] += Math.random() * 0.002 + 0.001; // Strong upward bias
            this.particleVelocities[idx + 2] += (Math.random() - 0.5) * 0.0005; // Less horizontal diffusion
            
            // Ventilation effects
            if (ventilationActive) {
                // Increased dissipation
                this.particleVelocities[idx] *= 0.98;
                this.particleVelocities[idx + 1] *= 0.98;
                this.particleVelocities[idx + 2] *= 0.98;
                
                // Slight upward drift (natural gas rises)
                this.particleVelocities[idx + 1] += 0.002;
            }
            
            if (fanActive) {
                // Strong directional force towards fan
                const fanDirection = new THREE.Vector3();
                fanDirection.subVectors(this.fan.position, new THREE.Vector3(positions[idx], positions[idx + 1], positions[idx + 2]));
                fanDirection.normalize();
                fanDirection.multiplyScalar(0.01);
                
                this.particleVelocities[idx] += fanDirection.x;
                this.particleVelocities[idx + 1] += fanDirection.y;
                this.particleVelocities[idx + 2] += fanDirection.z;
            }
            
            // Damping
            this.particleVelocities[idx] *= 0.99;
            this.particleVelocities[idx + 1] *= 0.99;
            this.particleVelocities[idx + 2] *= 0.99;
            
            // Reset particles that go too far
            if (Math.abs(positions[idx]) > 20 || Math.abs(positions[idx + 2]) > 20 || positions[idx + 1] > 10) {
                positions[idx] = this.gasSource.position.x + (Math.random() - 0.5) * 0.5;
                positions[idx + 1] = this.gasSource.position.y;
                positions[idx + 2] = this.gasSource.position.z + (Math.random() - 0.5) * 0.5;
                
                this.particleVelocities[idx] = (Math.random() - 0.5) * 0.02;
                this.particleVelocities[idx + 1] = Math.random() * 0.02 + 0.01;
                this.particleVelocities[idx + 2] = (Math.random() - 0.5) * 0.02;
            }
        }
        
        // Hide particles beyond active count
        for (let i = this.activeParticles; i < this.particleCount; i++) {
            const idx = i * 3;
            positions[idx] = 1000; // Move far away
        }
        
        // Update the geometry to show changes
        this.particles.geometry.attributes.position.needsUpdate = true;
    }
    
    updateFogAndColor() {
        // Create fog effect based on gas level
        const fogIntensity = Math.max(0, (this.gasLevel - 20) / 80); // Start fog at 20% gas level
        
        // Update scene fog density
        if (this.gasLevel > 20) {
            this.scene.fog = new THREE.Fog(0x666666, 1, 15 + (1 - fogIntensity) * 85); // Gray fog that gets thicker
            this.scene.fog.density = fogIntensity * 0.02;
        } else {
            // Clear fog when gas level is low
            this.scene.fog = new THREE.Fog(0x87CEEB, 10, 100);
        }
        
        // Update particle color based on gas level
        if (this.gasLevel < 30) {
            this.particles.material.color.setHex(0x888888); // Gray
        } else if (this.gasLevel < 60) {
            this.particles.material.color.setHex(0xffaa00); // Orange
        } else {
            this.particles.material.color.setHex(0xff4444); // Red
        }
        
        // Update particle opacity based on gas level
        this.particles.material.opacity = 0.1 + (this.gasLevel / 100) * 0.4;
    }
    
    updateGasIndicator() {
        const gasLevelElement = document.getElementById('gasLevel');
        gasLevelElement.style.width = this.gasLevel + '%';
        
        // Change color based on level - matching the progress bar style
        if (this.gasLevel < 30) {
            gasLevelElement.style.background = 'linear-gradient(to right, #ff6b35, #f77b00)';
        } else if (this.gasLevel < 70) {
            gasLevelElement.style.background = 'linear-gradient(to right, #f77b00, #ff5722)';
        } else {
            gasLevelElement.style.background = 'linear-gradient(to right, #ff5722, #d32f2f)';
        }
    }
    
    updateGasDetector() {
        if (!this.gasDetector || !this.gasDetector.userData.leds) return;
        
        const leds = this.gasDetector.userData.leds;
        const time = Date.now() * 0.001; // Convert to seconds
        
        // Reset all LEDs
        leds.forEach(led => {
            led.material.emissiveIntensity = 0;
        });
        
        // Determine alarm level and activate LEDs/sounds
        let currentAlarmLevel = 0;
        
        if (this.gasLevel < 20) {
            // Safe - Green LED on
            const greenLed = leds.find(led => led.userData.name === 'green');
            if (greenLed) {
                greenLed.material.emissiveIntensity = 0.5;
            }
            currentAlarmLevel = 0;
        } else if (this.gasLevel < 50) {
            // Caution - Yellow LED blinking + slow alarm
            const yellowLed = leds.find(led => led.userData.name === 'yellow');
            if (yellowLed) {
                yellowLed.material.emissiveIntensity = Math.sin(time * 3) * 0.5 + 0.5; // Blinking
            }
            currentAlarmLevel = 1;
        } else {
            // Danger - Red LED blinking fast + loud alarm
            const redLed = leds.find(led => led.userData.name === 'red');
            if (redLed) {
                redLed.material.emissiveIntensity = Math.sin(time * 8) * 0.5 + 0.5; // Fast blinking
            }
            currentAlarmLevel = 2;
        }
        
        // Handle alarm sounds
        if (currentAlarmLevel !== this.lastAlarmLevel) {
            this.lastAlarmLevel = currentAlarmLevel;
            
            if (currentAlarmLevel === 1) {
                // Start slow alarm
                this.startSlowAlarm();
            } else if (currentAlarmLevel === 2) {
                // Start fast alarm
                this.startFastAlarm();
            } else {
                // Stop alarm
                this.stopAlarm();
            }
        }
        
        // Handle red screen flash when gas level exceeds 70%
        this.updateRedFlash();
    }
    
    updateRedFlash() {
        const redFlash = document.getElementById('redFlash');
        if (this.gasLevel > 70) {
            redFlash.classList.add('flashing');
        } else {
            redFlash.classList.remove('flashing');
        }
    }
    
    startSlowAlarm() {
        this.stopAlarm(); // Clear any existing alarm
        this.alarmInterval = setInterval(() => {
            this.playAlarm(600, 300); // Lower frequency, longer duration
        }, 1000); // Every second
    }
    
    startFastAlarm() {
        this.stopAlarm(); // Clear any existing alarm
        this.alarmInterval = setInterval(() => {
            this.playAlarm(1000, 150); // Higher frequency, shorter duration
        }, 400); // Every 400ms
    }
    
    stopAlarm() {
        if (this.alarmInterval) {
            clearInterval(this.alarmInterval);
            this.alarmInterval = null;
        }
    }
    
    updateMovement() {
        if (!this.controls.isLocked) return;
        
        const direction = new THREE.Vector3();
        const speed = 0.05;
        
        direction.z = Number(this.moveForward) - Number(this.moveBackward);
        direction.x = Number(this.moveRight) - Number(this.moveLeft);
        direction.normalize();
        
        if (this.moveForward || this.moveBackward) {
            this.velocity.z -= direction.z * speed;
        }
        if (this.moveLeft || this.moveRight) {
            this.velocity.x -= direction.x * speed;
        }
        
        // Store current position before movement
        const oldPosition = this.camera.position.clone();
        
        // Apply velocity
        this.controls.moveRight(-this.velocity.x);
        this.controls.moveForward(-this.velocity.z);
        
        // Check collision and revert if needed
        if (this.roomBounds && !this.isPositionValid(this.camera.position)) {
            this.camera.position.copy(oldPosition);
            this.velocity.set(0, 0, 0); // Stop movement on collision
        }
        
        // Damping
        this.velocity.x *= 0.9;
        this.velocity.z *= 0.9;
    }
    
    isPositionValid(position) {
        if (!this.roomBounds) return true;
        
        // Check if position is within room boundaries
        return position.x >= this.roomBounds.minX &&
               position.x <= this.roomBounds.maxX &&
               position.z >= this.roomBounds.minZ &&
               position.z <= this.roomBounds.maxZ &&
               position.y >= this.roomBounds.minY &&
               position.y <= this.roomBounds.maxY;
    }
    
    checkInteractionHints() {
        if (!this.controls.isLocked) {
            document.getElementById('interactionHint').style.display = 'none';
            return;
        }
        
        this.raycaster.setFromCamera(this.mouse, this.camera);
        const intersects = this.raycaster.intersectObjects(this.interactableObjects);
        
        const hintElement = document.getElementById('interactionHint');
        if (intersects.length > 0) {
            const object = intersects[0].object;
            let hintText = 'Press E to ';
            
            switch (object.userData.type) {
                case 'gasSource':
                    hintText += object.userData.isOn ? 'turn OFF gas' : 'turn ON gas';
                    break;
                case 'door':
                    hintText += object.userData.isOpen ? 'close door' : 'open door';
                    break;
                case 'window':
                    hintText += object.userData.isOpen ? 'close window' : 'open window';
                    break;
                default:
                    break;
            }
            
            hintElement.textContent = hintText;
            hintElement.style.display = 'block';
        } else {
            hintElement.style.display = 'none';
        }
    }
    
    onWindowResize() {
        this.camera.aspect = window.innerWidth / window.innerHeight;
        this.camera.updateProjectionMatrix();
        this.renderer.setSize(window.innerWidth, window.innerHeight);
    }
    
    animate() {
        requestAnimationFrame(() => this.animate());
        
        this.updateMovement();
        this.updateGasSystem();
        this.updateGasDetector();
        this.checkInteractionHints();
        
        // No fan rotation in room-based setup
        
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize the simulation
const simulation = new GasSimulation();
