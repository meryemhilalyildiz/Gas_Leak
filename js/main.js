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
        this.lighter = null;
        this.gasMask = null;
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
        
        // Health and poisoning system
        this.playerHealth = 100;
        this.poisoningLevel = 0;
        this.symptoms = [];
        this.lastPoisoningTime = 0;
        this.maskProtectionActive = false;
        this.originalCameraFov = null;
        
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
        
        // Room tour system
        this.roomTourActive = false;
        this.tourStep = 0;
        this.tourPoints = [];
        this.tourTexts = [];
        this.tourCamera = null;
        this.tourDuration = 3000; // 3 seconds per point
        this.tourStartTime = 0;
        
        this.init();
    }
    
    init() {
        this.setupScene();
        this.setupLighting();
        this.setupControls();
        this.setupInteractionSystem();
        this.loadKitchenModel();
        this.loadLighterModel();
        this.loadGasMaskModel();
        this.createGasButton();
        this.createGasParticleSystem();
        this.createSmokeEffect();
        this.setupEventListeners();
        this.setupStartScreen();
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
    
    loadLighterModel() {
        const loader = new GLTFLoader();
        loader.load(
            'assets/lighter.glb',
            (gltf) => {
                const lighter = gltf.scene;
                
                // Scale and position the lighter
                lighter.scale.set(0.2, 0.2, 0.2);
                lighter.position.set(0, 8.5, 9);
                lighter.rotation.z = Math.PI / 2;
                
                // Enable shadows
                lighter.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                    }
                });
                
                // Tag as interactable
                lighter.userData = {
                    type: 'lighter',
                    interactable: true
                };
                
                this.lighter = lighter;
                this.scene.add(lighter);
                
                // Add all child meshes to interactable objects for raycasting
                lighter.traverse((child) => {
                    if (child.isMesh) {
                        child.userData = {
                            type: 'lighter',
                            interactable: true
                        };
                        this.interactableObjects.push(child);
                    }
                });
                
                console.log('Lighter loaded successfully at position:', lighter.position);
                console.log('Interactable objects count:', this.interactableObjects.length);
            },
            (progress) => {
                console.log('Loading lighter progress:', (progress.loaded / progress.total * 100) + '%');
            },
            (error) => {
                console.error('Error loading lighter model:', error);
            }
        );
    }
    
    createGasButton() {
        // Create a 3D gas control button
        const buttonGeometry = new THREE.CylinderGeometry(0.3, 0.3, 0.1, 32);
        const buttonMaterial = new THREE.MeshStandardMaterial({
            color: 0xffffff,
            metalness: 0.5,
            roughness: 0.5
        });
        
        this.gasButton = new THREE.Mesh(buttonGeometry, buttonMaterial);
        this.gasButton.position.set(-4.3, 8.3, 26); // User will adjust position
        this.gasButton.rotation.x = Math.PI ; // Face upward
        this.gasButton.castShadow = true;
        this.gasButton.receiveShadow = true;
        
        // Tag as interactable
        this.gasButton.userData = {
            type: 'gasButton',
            interactable: true
        };
        
        this.scene.add(this.gasButton);
        this.interactableObjects.push(this.gasButton);
        
        console.log('Gas button created at position:', this.gasButton.position);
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
                
                // Add all child meshes to interactable objects for raycasting
                doorGroup.traverse((child) => {
                    if (child.isMesh) {
                        child.userData = {
                            type: 'door',
                            interactable: true,
                            isOpen: false,
                            originalPosition: doorGroup.position.clone(),
                            originalRotation: doorGroup.rotation.clone(),
                            leftDoor: leftDoor,
                            rightDoor: rightDoor
                        };
                        this.interactableObjects.push(child);
                    }
                });
                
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
                
                let leftPane = null;
                let rightPane = null;
                let windowFrame = null;
                
                // Find window parts by analyzing mesh names and positions
                const allMeshes = [];
                window.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                        
                        const name = child.name.toLowerCase();
                        const pos = child.position;
                        
                        console.log('Window mesh:', child.name, 'position:', pos, 'isMesh:', child.isMesh);
                        
                        // Skip ring/cross symbols - don't make them interactable
                        if (name.includes('ring') || name.includes('+') || name.includes('cross')) {
                            console.log('Skipping ring/cross symbol:', child.name, 'position:', pos);
                            return; // Skip this mesh
                        }
                        
                        allMeshes.push(child);
                        
                        // Identify window parts based on position and naming
                        if (name.includes('frame') || name.includes('border') || name.includes('edge')) {
                            windowFrame = child;
                            console.log('Identified window frame:', child.name);
                        } else if (name.includes('curtain') || name.includes('drape') || name.includes('perde')) {
                            // Collect all curtains - don't split by position since they might have same position
                            if (!leftPane) {
                                leftPane = child; // First curtain
                                console.log('Identified first curtain:', child.name, 'position:', pos);
                            } else if (!rightPane) {
                                rightPane = child; // Second curtain
                                console.log('Identified second curtain:', child.name, 'position:', pos);
                            } else {
                                // If more than 2 curtains, add to array
                                if (!Array.isArray(leftPane)) {
                                    leftPane = [leftPane];
                                }
                                if (!Array.isArray(rightPane)) {
                                    rightPane = [rightPane];
                                }
                                leftPane.push(child);
                                console.log('Added additional curtain to left group:', child.name, 'position:', pos);
                            }
                        } else if (name.includes('left') || (pos.x < 0 && !name.includes('right'))) {
                            leftPane = child;
                            console.log('Identified left pane:', child.name, 'position:', pos);
                        } else if (name.includes('right') || (pos.x >= 0 && !name.includes('left'))) {
                            rightPane = child;
                            console.log('Identified right pane:', child.name, 'position:', pos);
                        }
                    }
                });
                
                // If no specific curtains found, use all meshes except frame as curtains
                if (!leftPane && !rightPane && allMeshes.length > 1) {
                    console.log('No specific curtains found, using all meshes as curtain parts');
                    // Sort by position to identify left and right
                    allMeshes.sort((a, b) => a.position.x - b.position.x);
                    
                    // Use first half as left, second half as right, or just use all as curtains
                    const midPoint = Math.floor(allMeshes.length / 2);
                    leftPane = allMeshes.slice(0, midPoint);
                    rightPane = allMeshes.slice(midPoint);
                    
                    console.log('Using', leftPane.length, 'meshes as left curtains');
                    console.log('Using', rightPane.length, 'meshes as right curtains');
                }
                
                // Store window parts for later use
                window.userData = { 
                    type: 'window', 
                    isOpen: false,
                    interactable: true,
                    originalPosition: window.position.clone(),
                    originalRotation: window.rotation.clone(),
                    leftPane: leftPane,
                    rightPane: rightPane,
                    windowFrame: windowFrame
                };
                
                this.window = window;
                this.scene.add(window);
                this.interactableObjects.push(window);
                
                // Add all child meshes to interactable objects for raycasting
                window.traverse((child) => {
                    if (child.isMesh) {
                        child.userData = {
                            type: 'window',
                            interactable: true,
                            isOpen: false,
                            originalPosition: window.position.clone(),
                            originalRotation: window.rotation.clone(),
                            leftPane: leftPane,
                            rightPane: rightPane,
                            windowFrame: windowFrame
                        };
                        this.interactableObjects.push(child);
                    }
                });
                
                console.log('Window model loaded successfully:', {
                    leftPane: !!leftPane,
                    rightPane: !!rightPane,
                    windowFrame: !!windowFrame
                });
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
    
    loadGasMaskModel() {
        const loader = new GLTFLoader();
        loader.load(
            'assets/gas_mask.glb',
            (gltf) => {
                const mask = gltf.scene;
                
                // Position the mask in the room - more visible and larger
                mask.position.set(-28, 4, -10);
                mask.scale.set(1.5, 1.5, 1.5);
                
                // Store original position for dynamic positioning
                mask.userData.originalPosition = mask.position.clone();
                
                // Enable shadows for all meshes
                mask.traverse((child) => {
                    if (child.isMesh) {
                        child.castShadow = true;
                        child.receiveShadow = true;
                    }
                });
                
                // Set up interaction data
                mask.userData = { 
                    type: 'gasMask', 
                    isWorn: false,
                    interactable: true,
                    originalPosition: mask.position.clone(),
                    originalRotation: mask.rotation.clone(),
                    isDragging: false,
                    isRotating: false
                };
                
                this.gasMask = mask;
                this.scene.add(this.gasMask);
                this.interactableObjects.push(this.gasMask);
                
                // Add all child meshes to interactable objects for raycasting
                mask.traverse((child) => {
                    if (child.isMesh) {
                        child.userData = {
                            type: 'gasMask',
                            interactable: true,
                            isWorn: false,
                            originalPosition: mask.position.clone(),
                            originalRotation: mask.rotation.clone(),
                            isDragging: false,
                            isRotating: false
                        };
                        this.interactableObjects.push(child);
                    }
                });
                
                console.log('Gas mask GLB model loaded successfully');
            },
            (progress) => {
                console.log('Gas mask loading progress:', (progress.loaded / progress.total * 100) + '%');
            },
            (error) => {
                console.error('Error loading gas mask model:', error);
                // Fallback to basic mask if GLB loading fails
                this.createBasicGasMask();
            }
        );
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
    
    createSmokeEffect() {
        const smokeCount = 2000;
        const smokeGeometry = new THREE.BufferGeometry();
        const smokePositions = new Float32Array(smokeCount * 3);
        const smokeVelocities = [];
        
        // User will adjust this position
        this.smokePosition = new THREE.Vector3(-2.8, 8.3, 26);
        
        for (let i = 0; i < smokeCount; i++) {
            smokePositions[i * 3] = this.smokePosition.x;
            smokePositions[i * 3 + 1] = this.smokePosition.y;
            smokePositions[i * 3 + 2] = this.smokePosition.z;
            
            smokeVelocities.push({
                x: (Math.random() - 0.5) * 0.05,
                y: Math.random() * 0.03 + 0.02,
                z: (Math.random() - 0.5) * 0.05
            });
        }
        
        smokeGeometry.setAttribute('position', new THREE.BufferAttribute(smokePositions, 3));
        
        const smokeMaterial = new THREE.PointsMaterial({
            color: 0x888888,
            size: 0.5,
            transparent: true,
            opacity: 0.4,
            blending: THREE.NormalBlending
        });
        
        this.smokeParticles = new THREE.Points(smokeGeometry, smokeMaterial);
        this.smokeParticles.userData = { velocities: smokeVelocities };
        this.scene.add(this.smokeParticles);
        
        console.log('Smoke effect created at position:', this.smokePosition);
    }
    
    updateSmokeEffect() {
        if (!this.smokeParticles) return;
        
        // Hide smoke when gas is off
        if (!this.gasSourceActive) {
            this.smokeParticles.visible = false;
            return;
        }
        
        this.smokeParticles.visible = true;
        
        const positions = this.smokeParticles.geometry.attributes.position.array;
        const velocities = this.smokeParticles.userData.velocities;
        
        for (let i = 0; i < velocities.length; i++) {
            positions[i * 3] += velocities[i].x;
            positions[i * 3 + 1] += velocities[i].y;
            positions[i * 3 + 2] += velocities[i].z;
            
            // Reset particle if it goes too high
            if (positions[i * 3 + 1] > this.smokePosition.y + 5) {
                positions[i * 3] = this.smokePosition.x;
                positions[i * 3 + 1] = this.smokePosition.y;
                positions[i * 3 + 2] = this.smokePosition.z;
            }
        }
        
        this.smokeParticles.geometry.attributes.position.needsUpdate = true;
    }
    
    setupStartScreen() {
        const startButton = document.getElementById('startButton');
        const startScreen = document.getElementById('startScreen');
        
        startButton.addEventListener('click', () => {
            this.gameStarted = true;
            startScreen.style.display = 'none';
            this.startRoomTour();
            this.animate();
        });
    }
    
    setupGasControlButton() {
        const gasButton = document.getElementById('gasControlButton');
        gasButton.addEventListener('click', () => {
            this.toggleGasSource();
        });
    }
    
    startRoomTour() {
        this.roomTourActive = true;
        this.tourStep = 0;
        this.tourStartTime = Date.now();
        this.setupTourPoints();
        this.showTourText();
        
        // Store original camera position
        this.originalCameraPosition = this.camera.position.clone();
        this.originalCameraRotation = this.camera.rotation.clone();
        
        // Disable controls during tour
        this.controls.unlock();
        
        // Disable PointerLockControls completely during tour
        this.controls.enabled = false;
        
        console.log('Room tour started');
    }
    
    setupTourPoints() {
        // Define tour points and their descriptions
        this.tourPoints = [
            {
                position: new THREE.Vector3(0, 10, 15), // Near gas source
                target: new THREE.Vector3(-2.8, 8.3, 26),
                text: "GAZ KAYNAĞI\nGaz kaçağının başladığı nokta.\nE tuşu ile kapatabilirsiniz.",
                duration: 4000
            },
            {
                position: new THREE.Vector3(-7, 10, -10), // 2 units left of window
                target: new THREE.Vector3(-20.2, 4, -10),
                text: "PENCERE\nHava almak için açabilirsiniz.\nE tuşu ile aç/kapat.",
                duration: 4000
            },
            {
                position: new THREE.Vector3(-3, 10, 10), // 3 units left, 5 units back in -z direction
                target: new THREE.Vector3(0, 11.5, 0),
                text: "KAPI\nHavalandırma için açabilirsiniz.\nE tuşu ile aç/kapat.",
                duration: 4000
            },
            {
                position: new THREE.Vector3(-20, 10, -5), // Near gas mask
                target: new THREE.Vector3(-28, 4, -10),
                text: "GAZ MASKESİ\nGazdan korunmak için takabilirsiniz.\nE tuşu ile tak/çıkart.",
                duration: 4000
            }
        ];
    }
    
    showTourText() {
        const currentPoint = this.tourPoints[this.tourStep];
        
        // Create tour text overlay
        const tourOverlay = document.createElement('div');
        tourOverlay.id = 'tourOverlay';
        tourOverlay.style.cssText = `
            position: fixed;
            top: 50%;
            left: 50%;
            transform: translate(-50%, -50%);
            background: rgba(0, 0, 0, 0.8);
            color: white;
            padding: 30px;
            border-radius: 15px;
            font-family: Arial, sans-serif;
            font-size: 24px;
            text-align: center;
            z-index: 1000;
            max-width: 600px;
            border: 3px solid #ff6b35;
            box-shadow: 0 0 30px rgba(255, 107, 53, 0.5);
            animation: fadeIn 0.5s ease-in;
        `;
        
        tourOverlay.innerHTML = `
            <div style="font-weight: bold; margin-bottom: 15px; color: #ff6b35;">
                ÖNEMLİ NOKTA ${this.tourStep + 1} / ${this.tourPoints.length}
            </div>
            <div style="white-space: pre-line; line-height: 1.6;">
                ${currentPoint.text}
            </div>
            <div style="margin-top: 20px; font-size: 16px; color: #ccc;">
                Bir sonraki noktaya ${currentPoint.duration/1000} saniye içinde geçilecek...
            </div>
            <button id="skipTourButton" style="
                margin-top: 20px;
                padding: 10px 20px;
                background: #ff6b35;
                color: white;
                border: none;
                border-radius: 8px;
                cursor: pointer;
                font-size: 16px;
            ">Turu Atla</button>
        `;
        
        // Remove existing overlay if any
        const existingOverlay = document.getElementById('tourOverlay');
        if (existingOverlay) {
            existingOverlay.remove();
        }
        
        document.body.appendChild(tourOverlay);
        
        // Add skip button functionality
        document.getElementById('skipTourButton').addEventListener('click', () => {
            this.endRoomTour();
        });
        
        // Add fade-in animation
        const style = document.createElement('style');
        style.textContent = `
            @keyframes fadeIn {
                from { opacity: 0; transform: translate(-50%, -50%) scale(0.8); }
                to { opacity: 1; transform: translate(-50%, -50%) scale(1); }
            }
        `;
        document.head.appendChild(style);
    }
    
    updateRoomTour() {
        if (!this.roomTourActive) return;
        
        const currentTime = Date.now();
        const currentPoint = this.tourPoints[this.tourStep];
        const elapsed = currentTime - this.tourStartTime;
        
        if (elapsed >= currentPoint.duration) {
            // Move to next point
            this.tourStep++;
            this.tourStartTime = currentTime;
            
            if (this.tourStep >= this.tourPoints.length) {
                // Tour completed
                this.endRoomTour();
                return;
            }
            
            // Show next point
            this.showTourText();
        }
        
        // Smooth camera movement to current point
        const targetPoint = this.tourPoints[this.tourStep];
        const progress = Math.min(elapsed / 1000, 1); // Smooth over 1 second
        
        // Update camera position
        this.camera.position.lerpVectors(
            this.camera.position,
            targetPoint.position,
            progress * 0.1
        );
        
        // Calculate direction to target
        const direction = new THREE.Vector3();
        direction.subVectors(targetPoint.target, this.camera.position);
        direction.normalize();
        
        // Create rotation matrix from direction
        const matrix = new THREE.Matrix4();
        matrix.lookAt(this.camera.position, targetPoint.target, new THREE.Vector3(0, 1, 0));
        
        // Apply rotation to camera
        const quaternion = new THREE.Quaternion();
        quaternion.setFromRotationMatrix(matrix);
        this.camera.quaternion.slerp(quaternion, progress * 0.1);
        
        // Force update camera matrix
        this.camera.updateMatrix();
        this.camera.updateMatrixWorld();
    }
    
    endRoomTour() {
        this.roomTourActive = false;
        
        // Remove tour overlay
        const tourOverlay = document.getElementById('tourOverlay');
        if (tourOverlay) {
            tourOverlay.remove();
        }
        
        // Restore original camera position
        this.camera.position.copy(this.originalCameraPosition);
        this.camera.rotation.copy(this.originalCameraRotation);
        
        // Re-enable PointerLockControls
        this.controls.enabled = true;
        
        // Enable controls
        this.controls.lock();
        
        console.log('Room tour completed');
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
        oscillator.type = 'square';
        
        gainNode.gain.setValueAtTime(0.15, this.audioContext.currentTime);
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
        // If object is a child mesh, find the parent with the correct type
        let targetObject = object;
        let current = object;
        
        // Traverse up to find the parent with userData.type
        while (current.parent) {
            if (current.parent.userData && current.parent.userData.type) {
                targetObject = current.parent;
                break;
            }
            current = current.parent;
        }
        
        const userData = targetObject.userData;
        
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
                
            case 'lighter':
                // Check gas level for victory or explosion
                if (this.gasLevel <= 0 && !this.gasSourceActive) {
                    // Victory condition - no gas and gas source is off
                    this.triggerVictory();
                } else if (this.gasSourceActive) {
                    // Explosion if gas source is active
                    this.triggerExplosion();
                } else {
                    console.log('Lighter used but gas is present - no effect');
                }
                break;
                
                            
            case 'gasButton':
                // Toggle gas source
                this.gasSourceActive = !this.gasSourceActive;
                // Visual feedback - change button color
                if (this.gasSourceActive) {
                    object.material.color.setHex(0xff0000); // Red when gas is on
                } else {
                    object.material.color.setHex(0x00ff00); // Green when gas is off
                }
                console.log('Gas source is now:', this.gasSourceActive ? 'ON' : 'OFF');
                break;
                
            case 'door':
                userData.isOpen = !userData.isOpen;
                console.log('Door toggle:', userData.isOpen);
                console.log('Left door:', !!userData.leftDoor, 'Right door:', !!userData.rightDoor);
                
                // Update the main door object's userData
                if (this.door && this.door.userData) {
                    this.door.userData.isOpen = userData.isOpen;
                }
                
                // Animate door rotation
                this.animateDoor(object, userData.isOpen);
                break;
                
            case 'window':
                userData.isOpen = !userData.isOpen;
                
                // Update the main window object's userData
                if (this.window && this.window.userData) {
                    this.window.userData.isOpen = userData.isOpen;
                }
                
                // Handle window parts - hide/show left and right panes, keep frame visible
                const windowParts = userData.leftPane || userData.rightPane || userData.windowFrame ? 
                    userData : object.userData;
                
                console.log('Window toggle - isOpen:', userData.isOpen);
                console.log('Window parts found:', {
                    leftPane: !!windowParts.leftPane,
                    rightPane: !!windowParts.rightPane,
                    windowFrame: !!windowParts.windowFrame
                });
                
                if (windowParts.leftPane) {
                    if (Array.isArray(windowParts.leftPane)) {
                        // Handle array of meshes
                        windowParts.leftPane.forEach(mesh => {
                            mesh.visible = !userData.isOpen;
                        });
                        console.log('Left curtains visibility set to:', !userData.isOpen, '(', windowParts.leftPane.length, 'meshes)');
                    } else {
                        // Handle single mesh
                        windowParts.leftPane.visible = !userData.isOpen;
                        console.log('Left curtain visibility set to:', !userData.isOpen);
                    }
                } else {
                    console.log('Left curtain not found!');
                }
                
                if (windowParts.rightPane) {
                    if (Array.isArray(windowParts.rightPane)) {
                        // Handle array of meshes
                        windowParts.rightPane.forEach(mesh => {
                            mesh.visible = !userData.isOpen;
                        });
                        console.log('Right curtains visibility set to:', !userData.isOpen, '(', windowParts.rightPane.length, 'meshes)');
                    } else {
                        // Handle single mesh
                        windowParts.rightPane.visible = !userData.isOpen;
                        console.log('Right curtain visibility set to:', !userData.isOpen);
                    }
                } else {
                    console.log('Right curtain not found!');
                }
                
                // Keep window frame always visible
                if (windowParts.windowFrame) {
                    windowParts.windowFrame.visible = true;
                }
                
                // Fallback: if no specific parts found, hide the entire window
                if (!windowParts.leftPane && !windowParts.rightPane && !windowParts.windowFrame) {
                    object.visible = !userData.isOpen;
                    object.traverse((child) => {
                        if (child.isMesh) {
                            child.visible = !userData.isOpen;
                        }
                    });
                }
                break;
                
            case 'gasMask':
                this.toggleGasMask();
                break;
        }
        
        console.log(`Toggled ${userData.type}:`, userData);
    }
    
    animateDoor(door, isOpen) {
        // Simply hide/show the door instead of rotating
        door.visible = !isOpen;
        
        // Also hide all child meshes
        door.traverse((child) => {
            if (child.isMesh) {
                child.visible = !isOpen;
            }
        });
    }
    
    triggerExplosion() {
        // Stop the game
        this.controls.unlock();
        this.gameStarted = false;
        
        // Create explosion visual effect
        this.createExplosionEffect();
        
        // Show "ÖLDÜN" message
        this.showDeathScreen();
        
        // Play explosion sound
        this.playExplosionSound();
    }
    
    triggerDeathByGas() {
        // Stop the game
        this.controls.unlock();
        this.gameStarted = false;
        
        // Show "ÖLDÜN" message
        this.showDeathScreen();
        
        // Play death sound (different from explosion)
        this.playDeathSound();
    }
    
    triggerVictory() {
        // Stop the game
        this.controls.unlock();
        this.gameStarted = false;
        
        // Create confetti effect
        this.createConfettiEffect();
        
        // Show victory message
        this.showVictoryScreen();
        
        // Play victory sound
        this.playVictorySound();
    }
    
    createExplosionEffect() {
        // Create explosion particles
        const explosionGeometry = new THREE.BufferGeometry();
        const explosionCount = 500;
        const positions = new Float32Array(explosionCount * 3);
        const velocities = [];
        
        for (let i = 0; i < explosionCount; i++) {
            positions[i * 3] = this.camera.position.x;
            positions[i * 3 + 1] = this.camera.position.y;
            positions[i * 3 + 2] = this.camera.position.z;
            
            velocities.push({
                x: (Math.random() - 0.5) * 10,
                y: (Math.random() - 0.5) * 10,
                z: (Math.random() - 0.5) * 10
            });
        }
        
        explosionGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        
        const explosionMaterial = new THREE.PointsMaterial({
            color: 0xFF4400,
            size: 0.5,
            transparent: true,
            opacity: 1
        });
        
        this.explosionParticles = new THREE.Points(explosionGeometry, explosionMaterial);
        this.explosionParticles.userData = { velocities: velocities };
        this.scene.add(this.explosionParticles);
        
        // Animate explosion
        this.animateExplosion();
    }
    
    animateExplosion() {
        if (!this.explosionParticles) return;
        
        const positions = this.explosionParticles.geometry.attributes.position.array;
        const velocities = this.explosionParticles.userData.velocities;
        
        for (let i = 0; i < velocities.length; i++) {
            positions[i * 3] += velocities[i].x * 0.05;
            positions[i * 3 + 1] += velocities[i].y * 0.05;
            positions[i * 3 + 2] += velocities[i].z * 0.05;
        }
        
        this.explosionParticles.geometry.attributes.position.needsUpdate = true;
        this.explosionParticles.material.opacity -= 0.02;
        
        if (this.explosionParticles.material.opacity > 0) {
            requestAnimationFrame(() => this.animateExplosion());
        } else {
            this.scene.remove(this.explosionParticles);
        }
    }
    
    createConfettiEffect() {
        // Create confetti particles
        const confettiGeometry = new THREE.BufferGeometry();
        const confettiCount = 1000;
        const positions = new Float32Array(confettiCount * 3);
        const colors = new Float32Array(confettiCount * 3);
        const velocities = [];
        
        const confettiColors = [
            [1, 0, 0], // Red
            [0, 1, 0], // Green
            [0, 0, 1], // Blue
            [1, 1, 0], // Yellow
            [1, 0, 1], // Magenta
            [0, 1, 1], // Cyan
            [1, 0.5, 0], // Orange
            [0.5, 0, 1], // Purple
        ];
        
        for (let i = 0; i < confettiCount; i++) {
            // Start from camera position
            positions[i * 3] = this.camera.position.x;
            positions[i * 3 + 1] = this.camera.position.y + 2;
            positions[i * 3 + 2] = this.camera.position.z;
            
            // Random colors
            const color = confettiColors[Math.floor(Math.random() * confettiColors.length)];
            colors[i * 3] = color[0];
            colors[i * 3 + 1] = color[1];
            colors[i * 3 + 2] = color[2];
            
            // Random velocities with upward bias
            velocities.push({
                x: (Math.random() - 0.5) * 8,
                y: Math.random() * 5 + 3,
                z: (Math.random() - 0.5) * 8
            });
        }
        
        confettiGeometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
        confettiGeometry.setAttribute('color', new THREE.BufferAttribute(colors, 3));
        
        const confettiMaterial = new THREE.PointsMaterial({
            size: 0.3,
            transparent: true,
            opacity: 1,
            vertexColors: true,
            blending: THREE.AdditiveBlending
        });
        
        this.confettiParticles = new THREE.Points(confettiGeometry, confettiMaterial);
        this.confettiParticles.userData = { velocities: velocities };
        this.scene.add(this.confettiParticles);
        
        // Animate confetti
        this.animateConfetti();
    }
    
    animateConfetti() {
        if (!this.confettiParticles) return;
        
        const positions = this.confettiParticles.geometry.attributes.position.array;
        const velocities = this.confettiParticles.userData.velocities;
        
        for (let i = 0; i < velocities.length; i++) {
            positions[i * 3] += velocities[i].x * 0.02;
            positions[i * 3 + 1] += velocities[i].y * 0.02;
            positions[i * 3 + 2] += velocities[i].z * 0.02;
            
            // Add gravity
            velocities[i].y -= 0.1;
            
            // Add some rotation/spin effect
            velocities[i].x += (Math.random() - 0.5) * 0.02;
            velocities[i].z += (Math.random() - 0.5) * 0.02;
        }
        
        this.confettiParticles.geometry.attributes.position.needsUpdate = true;
        
        // Fade out slowly
        if (this.confettiParticles.material.opacity > 0.3) {
            this.confettiParticles.material.opacity -= 0.002;
            requestAnimationFrame(() => this.animateConfetti());
        }
    }
    
    showDeathScreen() {
        // Create death screen overlay
        const deathScreen = document.createElement('div');
        deathScreen.id = 'deathScreen';
        deathScreen.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(255, 0, 0, 0.8);
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            z-index: 1000;
            font-family: Arial, sans-serif;
        `;
        
        const deathText = document.createElement('h1');
        deathText.textContent = 'ÖLDÜN';
        deathText.style.cssText = `
            font-size: 120px;
            color: white;
            text-shadow: 0 0 20px black;
            margin-bottom: 20px;
            animation: shake 0.5s infinite;
        `;
        
        const restartButton = document.createElement('button');
        restartButton.textContent = 'Yeniden Başla';
        restartButton.style.cssText = `
            padding: 20px 40px;
            font-size: 24px;
            background: white;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            margin-top: 30px;
        `;
        restartButton.onclick = () => location.reload();
        
        deathScreen.appendChild(deathText);
        deathScreen.appendChild(restartButton);
        document.body.appendChild(deathScreen);
        
        // Add shake animation
        const style = document.createElement('style');
        style.textContent = `
            @keyframes shake {
                0%, 100% { transform: translateX(0); }
                25% { transform: translateX(-10px); }
                75% { transform: translateX(10px); }
            }
        `;
        document.head.appendChild(style);
    }
    
    showVictoryScreen() {
        // Create victory screen overlay
        const victoryScreen = document.createElement('div');
        victoryScreen.id = 'victoryScreen';
        victoryScreen.style.cssText = `
            position: fixed;
            top: 0;
            left: 0;
            width: 100%;
            height: 100%;
            background: rgba(0, 255, 0, 0.8);
            display: flex;
            flex-direction: column;
            justify-content: center;
            align-items: center;
            z-index: 1000;
            font-family: Arial, sans-serif;
        `;
        
        const victoryText = document.createElement('h1');
        victoryText.textContent = 'Gaz Kaçağı Yok';
        victoryText.style.cssText = `
            font-size: 80px;
            color: white;
            text-shadow: 0 0 20px black;
            margin-bottom: 20px;
            animation: bounce 1s infinite;
        `;
        
        const congratsText = document.createElement('h2');
        congratsText.textContent = 'Tebrikler!';
        congratsText.style.cssText = `
            font-size: 60px;
            color: white;
            text-shadow: 0 0 15px black;
            margin-bottom: 30px;
            animation: pulse 1.5s infinite;
        `;
        
        const restartButton = document.createElement('button');
        restartButton.textContent = 'Yeniden Başla';
        restartButton.style.cssText = `
            padding: 20px 40px;
            font-size: 24px;
            background: white;
            border: none;
            border-radius: 10px;
            cursor: pointer;
            margin-top: 30px;
        `;
        restartButton.onclick = () => location.reload();
        
        victoryScreen.appendChild(victoryText);
        victoryScreen.appendChild(congratsText);
        victoryScreen.appendChild(restartButton);
        document.body.appendChild(victoryScreen);
        
        // Add victory animations
        const style = document.createElement('style');
        style.textContent = `
            @keyframes bounce {
                0%, 100% { transform: translateY(0); }
                50% { transform: translateY(-20px); }
            }
            @keyframes pulse {
                0%, 100% { transform: scale(1); }
                50% { transform: scale(1.1); }
            }
        `;
        document.head.appendChild(style);
    }
    
    playExplosionSound() {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.setValueAtTime(100, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(20, this.audioContext.currentTime + 1);
        oscillator.type = 'sawtooth';
        
        gainNode.gain.setValueAtTime(0.5, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 1);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 1);
    }
    
    playDeathSound() {
        if (!this.audioContext) return;
        
        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);
        
        oscillator.frequency.setValueAtTime(300, this.audioContext.currentTime);
        oscillator.frequency.exponentialRampToValueAtTime(50, this.audioContext.currentTime + 2);
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(0.3, this.audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + 2);
        
        oscillator.start(this.audioContext.currentTime);
        oscillator.stop(this.audioContext.currentTime + 2);
    }
    
    playVictorySound() {
        if (!this.audioContext) return;
        
        // Create a triumphant victory sound with multiple oscillators
        const playNote = (frequency, startTime, duration) => {
            const oscillator = this.audioContext.createOscillator();
            const gainNode = this.audioContext.createGain();
            
            oscillator.connect(gainNode);
            gainNode.connect(this.audioContext.destination);
            
            oscillator.frequency.setValueAtTime(frequency, this.audioContext.currentTime + startTime);
            oscillator.type = 'sine';
            
            gainNode.gain.setValueAtTime(0.2, this.audioContext.currentTime + startTime);
            gainNode.gain.exponentialRampToValueAtTime(0.01, this.audioContext.currentTime + startTime + duration);
            
            oscillator.start(this.audioContext.currentTime + startTime);
            oscillator.stop(this.audioContext.currentTime + startTime + duration);
        };
        
        // Play a victory melody
        const melody = [
            { note: 523.25, time: 0, duration: 0.2 }, // C5
            { note: 659.25, time: 0.2, duration: 0.2 }, // E5
            { note: 783.99, time: 0.4, duration: 0.2 }, // G5
            { note: 1046.50, time: 0.6, duration: 0.4 }, // C6 (high)
        ];
        
        melody.forEach(({ note, time, duration }) => {
            playNote(note, time, duration);
        });
    }
    
    updateGasSystem() {
        // Environment effects from door and window
        const ventilationActive = (this.door && this.door.userData.isOpen) || (this.window && this.window.userData.isOpen);
        
        // Only increase gas level if gas source is active
        if (this.gasSourceActive) {
            // Slower increase when door/window is open
            const increaseRate = ventilationActive ? 0.03 : 0.08;
            this.gasLevel = Math.min(100, this.gasLevel + increaseRate);
        }
        
        // Only decrease gas if ventilation is active AND gas source is off
        if (ventilationActive && !this.gasSourceActive) {
            this.gasLevel = Math.max(0, this.gasLevel - 0.15);
        }
        
        // Update poisoning effects based on gas level
        this.updatePoisoningEffects();
        
        // Check if gas level reached 100% and trigger death screen
        if (this.gasLevel >= 100 && this.gameStarted) {
            this.triggerDeathByGas();
        }
        
        // Update UI
        this.updateGasIndicator();
        this.updateHealthBar();
        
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
    
    updatePoisoningEffects() {
        // Calculate poisoning level based on gas exposure - match gas level rate
        if (this.gasLevel > 10 && !this.maskProtectionActive) {
            this.poisoningLevel = Math.min(100, this.poisoningLevel + this.gasLevel * 0.01);
            this.playerHealth = Math.max(0, 100 - this.poisoningLevel);
        } else {
            // Slowly recover when gas level is low or mask is worn
            this.poisoningLevel = Math.max(0, this.poisoningLevel - this.gasLevel * 0.005);
            this.playerHealth = Math.min(100, this.playerHealth + this.gasLevel * 0.002);
        }
        
        // Add visual poisoning effects
        this.addPoisoningVisuals();
    }
    
    updateHealthBar() {
        const healthBar = document.getElementById('healthBar');
        if (healthBar) {
            const healthPercent = Math.max(0, this.playerHealth);
            healthBar.style.width = healthPercent + '%';
            
            // Change color based on health level
            if (healthPercent > 70) {
                healthBar.style.background = 'linear-gradient(to right, #4caf50, #45a049)';
            } else if (healthPercent > 40) {
                healthBar.style.background = 'linear-gradient(to right, #ff9800, #ff6b35)';
            } else {
                healthBar.style.background = 'linear-gradient(to right, #f44336, #d32f2f)';
            }
        }
    }
    
    addPoisoningVisuals() {
        // Update camera effects based on poisoning level
        if (this.poisoningLevel > 15) {
            // Add slow camera shake for poisoning
            const currentTime = Date.now();
            if (currentTime - this.lastPoisoningTime > 100) { // Only shake every 100ms
                this.camera.position.x += (Math.random() - 0.5) * 0.005;
                this.camera.position.y += (Math.random() - 0.5) * 0.002;
                this.lastPoisoningTime = currentTime;
            }
        }
        
        // Add vision blur effect at 50% health
        if (this.playerHealth < 50) {
            this.addVisionBlur();
        } else {
            this.removeVisionBlur();
        }
        
        // Update poisoning symptoms text
        this.updatePoisoningSymptoms();
    }
    
    addVisionBlur() {
        // Add blur effect to camera
        if (!this.originalCameraFov) {
            this.originalCameraFov = this.camera.fov;
        }
        
        // Gradually increase blur based on health
        const targetFov = Math.max(30, this.originalCameraFov - (50 - this.playerHealth) * 0.6);
        this.camera.fov += (targetFov - this.camera.fov) * 0.05;
        
        // Add slight camera movement for disorientation
        this.camera.rotation.z += (Math.random() - 0.5) * 0.001;
    }
    
    removeVisionBlur() {
        // Restore normal camera FOV
        if (this.originalCameraFov) {
            const targetFov = this.originalCameraFov;
            this.camera.fov += (targetFov - this.camera.fov) * 0.1;
            
            if (Math.abs(this.camera.fov - this.originalCameraFov) < 0.5) {
                this.camera.fov = this.originalCameraFov;
            }
        }
    }
    
    updatePoisoningSymptoms() {
        const symptomsText = document.getElementById('symptomsText');
        if (!symptomsText) return;
        
        let symptoms = [];
        let urgency = '';
        
        if (this.poisoningLevel > 15) {
            symptoms.push('🔥 Baş ağrısı');
            urgency = 'HAFİFLE ET!';
        }
        
        if (this.poisoningLevel > 30) {
            symptoms.push('😰 Bulanık');
            urgency = 'PENCEREYİ AÇ!';
        }
        
        if (this.poisoningLevel > 50) {
            symptoms.push('💨 Nefes darlığı');
            urgency = 'DERHAL HAVA AL!';
        }
        
        if (this.poisoningLevel > 70) {
            symptoms.push('😵 Baş dönmesi');
            urgency = 'BİLİNCİ YERİNE GİT!';
        }
        
        // Update symptoms display
        symptomsText.innerHTML = `
            <div style="color: white; font-size: 12px; text-shadow: 1px 1px 2px black;">
                ${urgency ? `<div style="font-weight: bold; margin-bottom: 8px; color: ${this.getUrgencyColor(urgency)};">${urgency}</div>` : ''}
                ${symptoms.map(s => `<div style="margin: 3px 0;">${s}</div>`).join('')}
            </div>
        `;
    }
    
    getUrgencyColor(urgency) {
        if (urgency.includes('SON')) return '#ff0000';
        if (urgency.includes('DERHAL')) return '#ff6600';
        if (urgency.includes('HAFİFLE')) return '#ff9900';
        if (urgency.includes('PENCEREYİ')) return '#ffcc00';
        return '#ffffff';
    }
    
    toggleGasMask() {
        if (!this.gasMask) return;
        
        this.gasMask.userData.isWorn = !this.gasMask.userData.isWorn;
        
        // Add visual feedback
        if (this.gasMask.userData.isWorn) {
            // Mask is now worn - hide it and enable protection
            this.gasMask.visible = false;
            
            // Enable health protection
            this.maskProtectionActive = true;
            console.log('Gas mask equipped - health protected');
        } else {
            // Mask is now off - show it and disable protection
            this.gasMask.visible = true;
            
            // Disable health protection
            this.maskProtectionActive = false;
            console.log('Gas mask removed - health vulnerable');
        }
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
        // Adjust speed based on health level
        const baseSpeed = 0.05;
        const healthMultiplier = Math.max(0.2, this.playerHealth / 100);
        const speed = baseSpeed * healthMultiplier;
        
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
                case 'gasMask':
                    if (object.userData.isWorn) {
                        hintText += 'remove mask';
                    } else {
                        hintText += 'wear mask';
                    }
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
        
        // Update room tour if active
        if (this.roomTourActive) {
            this.updateRoomTour();
        } else {
            // Only update game systems when tour is not active
            this.updateMovement();
            this.updateGasSystem();
            this.updateGasDetector();
            this.updateSmokeEffect();
            this.checkInteractionHints();
        }
        
        // No fan rotation in room-based setup
        
        this.renderer.render(this.scene, this.camera);
    }
}

// Initialize the simulation
const simulation = new GasSimulation();
