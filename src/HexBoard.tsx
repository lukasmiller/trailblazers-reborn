import React, { useEffect, useRef, useState } from 'react';
import * as BABYLON from 'babylonjs';

const HexBoard: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [clickedHexes, setClickedHexes] = useState<Set<string>>(new Set());

  useEffect(() => {
    if (!canvasRef.current) return;

    const canvas = canvasRef.current;
    const engine = new BABYLON.Engine(canvas, true);
    const scene = new BABYLON.Scene(engine);
    scene.clearColor = new BABYLON.Color4(0.2, 0.2, 0.25, 1);

    // Camera setup - angled view like sitting at a table
    const camera = new BABYLON.ArcRotateCamera(
      'camera',
      Math.PI / 2,
      Math.PI / 4.5, // Increased angle by ~50% (was PI/3)
      60,
      new BABYLON.Vector3(10, 0, 10),
      scene
    );
    camera.attachControl(canvas, true);
    camera.lowerRadiusLimit = 30;
    camera.upperRadiusLimit = 100;

    // Lighting
    const light = new BABYLON.HemisphericLight(
      'light',
      new BABYLON.Vector3(0, 1, 0),
      scene
    );
    light.intensity = 0.8;

    const dirLight = new BABYLON.DirectionalLight(
      'dirLight',
      new BABYLON.Vector3(-1, -2, -1),
      scene
    );
    dirLight.intensity = 0.5;

    // Hex dimensions
    const hexRadius = 8;
    const hexHeight = 2.4;
    const rows = 20;
    const cols = 20;

    // Calculate hex spacing for flat-topped hexagons
    const hexWidth = Math.sqrt(3) * hexRadius; // width of flat-topped hex
    const hexHorizSpacing = hexWidth * 0.75; // 3/4 of width for horizontal spacing
    const hexVertSpacing = hexRadius * 2; // full diameter for vertical spacing

    // Create hex meshes
    const hexes: { mesh: BABYLON.Mesh; row: number; col: number }[] = [];

    // Create water layer first (so it's below everything)
    const waterSize = Math.max(cols * hexWidth, rows * hexRadius * 1.5) * 1.5;
    const water = BABYLON.MeshBuilder.CreateGround(
      'water',
      { width: waterSize, height: waterSize, subdivisions: 32 },
      scene
    );
    water.position.y = -hexHeight;
    water.position.x = (cols * hexWidth) / 2;
    water.position.z = (rows * hexRadius * 1.5) / 2;

    // Water material with animation
    const waterMaterial = new BABYLON.StandardMaterial('waterMat', scene);
    waterMaterial.diffuseColor = new BABYLON.Color3(0.1, 0.3, 0.6);
    waterMaterial.specularColor = new BABYLON.Color3(0.5, 0.5, 0.5);
    waterMaterial.alpha = 0.7;
    water.material = waterMaterial;

    // Animate water waves
    let time = 0;
    scene.registerBeforeRender(() => {
      time += 0.01;
      const positions = water.getVerticesData(BABYLON.VertexBuffer.PositionKind);
      if (positions) {
        for (let i = 0; i < positions.length; i += 3) {
          const x = positions[i];
          const z = positions[i + 2];
          positions[i + 1] = Math.sin(x * 0.2 + time) * 0.3 + Math.cos(z * 0.2 + time) * 0.3;
        }
        water.updateVerticesData(BABYLON.VertexBuffer.PositionKind, positions);
      }
    });

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        // Create cylinder for hex (6 sides)
        const hex = BABYLON.MeshBuilder.CreateCylinder(
          `hex_${row}_${col}`,
          {
            height: hexHeight,
            diameter: hexRadius * 2,
            tessellation: 6,
          },
          scene
        );

        // Position in honeycomb pattern
        const xOffset = row % 2 === 1 ? hexWidth / 2 : 0;
        hex.position.x = col * hexWidth + xOffset;
        hex.position.z = row * (hexRadius * 1.5); // Use 1.5 * radius for proper row spacing
        hex.position.y = 0;

        // Rotate to make hex flat-topped
        hex.rotation.y = Math.PI / 6;

        // Create material
        const mat = new BABYLON.StandardMaterial(`mat_${row}_${col}`, scene);
        mat.diffuseColor = new BABYLON.Color3(0.8, 0.1, 0.1);
        mat.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);
        hex.material = mat;

        // Add black outline
        hex.enableEdgesRendering();
        hex.edgesWidth = 4.0;
        hex.edgesColor = new BABYLON.Color4(0, 0, 0, 1);

        // Store reference
        hexes.push({ mesh: hex, row, col });
      }
    }

    // Create sloped beach with proper geometry
    const beachMaterial = new BABYLON.StandardMaterial('beachMat', scene);
    beachMaterial.diffuseColor = new BABYLON.Color3(0.9, 0.85, 0.7); // Sandy color
    beachMaterial.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);
    beachMaterial.ambientColor = new BABYLON.Color3(0.9, 0.85, 0.7);

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const xOffset = row % 2 === 1 ? hexWidth / 2 : 0;
        const hexX = col * hexWidth + xOffset;
        const hexZ = row * (hexRadius * 1.5);

        // Create beach using ribbon with proper path
        const beachInnerRadius = hexRadius + 0.2;
        const beachOuterRadius = hexRadius + 5; // Increased from 3 to 5 for wider beach
        const steps = 6;
        
        const innerPath = [];
        const outerPath = [];
        
        for (let i = 0; i <= 6; i++) {
          const angle = (Math.PI / 3) * i + Math.PI / 6;
          
          innerPath.push(new BABYLON.Vector3(
            beachInnerRadius * Math.cos(angle),
            hexHeight / 2 - 0.2, // Lowered by ~5% so hexagons stick out more
            beachInnerRadius * Math.sin(angle)
          ));
          
          outerPath.push(new BABYLON.Vector3(
            beachOuterRadius * Math.cos(angle),
            -hexHeight * 0.5, // Less steep - reduced from -hexHeight to -hexHeight * 0.5
            beachOuterRadius * Math.sin(angle)
          ));
        }
        
        const beach = BABYLON.MeshBuilder.CreateRibbon(
          `beach_${row}_${col}`,
          {
            pathArray: [innerPath, outerPath],
            closePath: true,
            closeArray: false,
            sideOrientation: BABYLON.Mesh.DOUBLESIDE,
          },
          scene
        );
        
        beach.position.x = hexX;
        beach.position.z = hexZ;
        beach.position.y = 0;
        beach.material = beachMaterial;
      }
    }

    // Create roads (small rectangles on hex edges)
    const roadWidth = 1.2; // Tripled from 0.4
    const roadLength = hexRadius; // Length of one hexagon side
    const roadHeight = 0.6; // Tripled from 0.2

    // Road material
    const roadMaterial = new BABYLON.StandardMaterial('roadMat', scene);
    roadMaterial.diffuseColor = new BABYLON.Color3(0.6, 0.4, 0.2); // Brown color
    roadMaterial.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const xOffset = row % 2 === 1 ? hexWidth / 2 : 0;
        const hexX = col * hexWidth + xOffset;
        const hexZ = row * (hexRadius * 1.5);

        // Create roads on all 6 edges of each hexagon
        // Edge 0: Top-right
        const road0 = BABYLON.MeshBuilder.CreateBox(
          `road_${row}_${col}_0`,
          { width: roadLength, height: roadHeight, depth: roadWidth },
          scene
        );
        road0.position.x = hexX + hexWidth / 4;
        road0.position.z = hexZ - hexRadius * 0.75;
        road0.position.y = hexHeight / 2 + roadHeight / 2;
        road0.rotation.y = -Math.PI / 6;
        road0.material = roadMaterial;

        // Edge 1: Right
        const road1 = BABYLON.MeshBuilder.CreateBox(
          `road_${row}_${col}_1`,
          { width: roadLength, height: roadHeight, depth: roadWidth },
          scene
        );
        road1.position.x = hexX + hexWidth / 2;
        road1.position.z = hexZ;
        road1.position.y = hexHeight / 2 + roadHeight / 2;
        road1.rotation.y = Math.PI / 2;
        road1.material = roadMaterial;

        // Edge 2: Bottom-right
        const road2 = BABYLON.MeshBuilder.CreateBox(
          `road_${row}_${col}_2`,
          { width: roadLength, height: roadHeight, depth: roadWidth },
          scene
        );
        road2.position.x = hexX + hexWidth / 4;
        road2.position.z = hexZ + hexRadius * 0.75;
        road2.position.y = hexHeight / 2 + roadHeight / 2;
        road2.rotation.y = Math.PI / 6;
        road2.material = roadMaterial;

        // Edge 3: Bottom-left
        const road3 = BABYLON.MeshBuilder.CreateBox(
          `road_${row}_${col}_3`,
          { width: roadLength, height: roadHeight, depth: roadWidth },
          scene
        );
        road3.position.x = hexX - hexWidth / 4;
        road3.position.z = hexZ + hexRadius * 0.75;
        road3.position.y = hexHeight / 2 + roadHeight / 2;
        road3.rotation.y = -Math.PI / 6;
        road3.material = roadMaterial;

        // Edge 4: Left
        const road4 = BABYLON.MeshBuilder.CreateBox(
          `road_${row}_${col}_4`,
          { width: roadLength, height: roadHeight, depth: roadWidth },
          scene
        );
        road4.position.x = hexX - hexWidth / 2;
        road4.position.z = hexZ;
        road4.position.y = hexHeight / 2 + roadHeight / 2;
        road4.rotation.y = Math.PI / 2;
        road4.material = roadMaterial;

        // Edge 5: Top-left
        const road5 = BABYLON.MeshBuilder.CreateBox(
          `road_${row}_${col}_5`,
          { width: roadLength, height: roadHeight, depth: roadWidth },
          scene
        );
        road5.position.x = hexX - hexWidth / 4;
        road5.position.z = hexZ - hexRadius * 0.75;
        road5.position.y = hexHeight / 2 + roadHeight / 2;
        road5.rotation.y = Math.PI / 6;
        road5.material = roadMaterial;
      }
    }

    // Create houses at hexagon corners (vertices)
    const houseMaterial = new BABYLON.StandardMaterial('houseMat', scene);
    houseMaterial.diffuseColor = new BABYLON.Color3(0.6, 0.3, 0.1); // Brown/wood color
    houseMaterial.specularColor = new BABYLON.Color3(0.2, 0.2, 0.2);

    const roofMaterial = new BABYLON.StandardMaterial('roofMat', scene);
    roofMaterial.diffuseColor = new BABYLON.Color3(0.8, 0.2, 0.2); // Red roof
    roofMaterial.specularColor = new BABYLON.Color3(0.1, 0.1, 0.1);

    const wallMaterial = new BABYLON.StandardMaterial('wallMat', scene);
    wallMaterial.diffuseColor = new BABYLON.Color3(0.5, 0.5, 0.5); // Gray stone
    wallMaterial.specularColor = new BABYLON.Color3(0.3, 0.3, 0.3);

    // Track which vertices we've already placed houses at to avoid duplicates
    const placedHouses = new Set<string>();
    const houseData = new Map<string, { small: BABYLON.Mesh[], large: BABYLON.Mesh[], isLarge: boolean }>();

    const createSmallHouse = (vx: number, vz: number, vertexKey: string) => {
      const houseWidth = 2 * 0.67;
      const baseHeight = 3 * 0.67; // Original visible height
      const houseHeight = baseHeight + hexHeight; // Add hexHeight to extend down
      const houseDepth = 2 * 0.67;
      const roofDiameter = 2.8 * 0.67;
      const roofHeight = 2 * 0.67;

      const houseBody = BABYLON.MeshBuilder.CreateBox(
        `house_body_small_${vertexKey}`,
        { width: houseWidth, height: houseHeight, depth: houseDepth },
        scene
      );
      houseBody.position.x = vx;
      houseBody.position.z = vz;
      houseBody.position.y = hexHeight / 2 + baseHeight / 2 - hexHeight / 2; // Shift down by hexHeight/2
      houseBody.material = houseMaterial;

      const roof = BABYLON.MeshBuilder.CreateCylinder(
        `house_roof_small_${vertexKey}`,
        { diameterTop: 0, diameterBottom: roofDiameter, height: roofHeight, tessellation: 4 },
        scene
      );
      roof.position.x = vx;
      roof.position.z = vz;
      roof.position.y = hexHeight / 2 + baseHeight + roofHeight / 2; // Keep at original position
      roof.rotation.y = Math.PI / 4;
      roof.material = roofMaterial;

      return [houseBody, roof];
    };

    const createLargeHouse = (vx: number, vz: number, vertexKey: string) => {
      const meshes: BABYLON.Mesh[] = [];
      
      // Larger house dimensions (2x the small house, then reduced by 33%)
      const houseWidth = 2 * 0.67 * 2 * 0.67;
      const baseHeight = 3 * 0.67 * 2 * 0.67; // Original visible height
      const houseHeight = baseHeight + hexHeight; // Add hexHeight to extend down
      const houseDepth = 2 * 0.67 * 2 * 0.67;
      const roofDiameter = 2.8 * 0.67 * 2 * 0.67;
      const roofHeight = 2 * 0.67 * 2 * 0.67;

      const houseBody = BABYLON.MeshBuilder.CreateBox(
        `house_body_large_${vertexKey}`,
        { width: houseWidth, height: houseHeight, depth: houseDepth },
        scene
      );
      houseBody.position.x = vx;
      houseBody.position.z = vz;
      houseBody.position.y = hexHeight / 2 + baseHeight / 2 - hexHeight / 2; // Shift down by hexHeight/2
      houseBody.material = houseMaterial;
      meshes.push(houseBody);

      const roof = BABYLON.MeshBuilder.CreateCylinder(
        `house_roof_large_${vertexKey}`,
        { diameterTop: 0, diameterBottom: roofDiameter, height: roofHeight, tessellation: 4 },
        scene
      );
      roof.position.x = vx;
      roof.position.z = vz;
      roof.position.y = hexHeight / 2 + baseHeight + roofHeight / 2; // Keep at original position
      roof.rotation.y = Math.PI / 4;
      roof.material = roofMaterial;
      meshes.push(roof);

      // Create square wall around the house
      const baseWallHeight = 1.5; // Original visible height
      const wallHeight = baseWallHeight + hexHeight; // Add hexHeight to extend down
      const wallThickness = 0.3;
      const wallDistance = houseWidth / 2 + 1;
      const wallLength = houseWidth + 2.5;

      // Front wall
      const wallFront = BABYLON.MeshBuilder.CreateBox(
        `wall_front_${vertexKey}`,
        { width: wallLength, height: wallHeight, depth: wallThickness },
        scene
      );
      wallFront.position.x = vx;
      wallFront.position.z = vz + wallDistance;
      wallFront.position.y = hexHeight / 2 + baseWallHeight / 2 - hexHeight / 2; // Shift down by hexHeight/2
      wallFront.material = wallMaterial;
      meshes.push(wallFront);

      // Back wall
      const wallBack = BABYLON.MeshBuilder.CreateBox(
        `wall_back_${vertexKey}`,
        { width: wallLength, height: wallHeight, depth: wallThickness },
        scene
      );
      wallBack.position.x = vx;
      wallBack.position.z = vz - wallDistance;
      wallBack.position.y = hexHeight / 2 + baseWallHeight / 2 - hexHeight / 2; // Shift down by hexHeight/2
      wallBack.material = wallMaterial;
      meshes.push(wallBack);

      // Left wall
      const wallLeft = BABYLON.MeshBuilder.CreateBox(
        `wall_left_${vertexKey}`,
        { width: wallThickness, height: wallHeight, depth: wallLength },
        scene
      );
      wallLeft.position.x = vx - wallDistance;
      wallLeft.position.z = vz;
      wallLeft.position.y = hexHeight / 2 + baseWallHeight / 2 - hexHeight / 2; // Shift down by hexHeight/2
      wallLeft.material = wallMaterial;
      meshes.push(wallLeft);

      // Right wall
      const wallRight = BABYLON.MeshBuilder.CreateBox(
        `wall_right_${vertexKey}`,
        { width: wallThickness, height: wallHeight, depth: wallLength },
        scene
      );
      wallRight.position.x = vx + wallDistance;
      wallRight.position.z = vz;
      wallRight.position.y = hexHeight / 2 + baseWallHeight / 2 - hexHeight / 2; // Shift down by hexHeight/2
      wallRight.material = wallMaterial;
      meshes.push(wallRight);

      return meshes;
    };

    for (let row = 0; row < rows; row++) {
      for (let col = 0; col < cols; col++) {
        const xOffset = row % 2 === 1 ? hexWidth / 2 : 0;
        const hexX = col * hexWidth + xOffset;
        const hexZ = row * (hexRadius * 1.5);

        // Check each of the 6 vertices of the hexagon
        for (let vertex = 0; vertex < 6; vertex++) {
          const angle = (Math.PI / 3) * vertex + Math.PI / 6;
          const vx = hexX + hexRadius * Math.cos(angle);
          const vz = hexZ + hexRadius * Math.sin(angle);

          // Create unique key for this vertex position
          const vertexKey = `${Math.round(vx * 100)}_${Math.round(vz * 100)}`;

          // Only place house if we haven't placed one here yet
          if (!placedHouses.has(vertexKey)) {
            placedHouses.add(vertexKey);

            const smallHouse = createSmallHouse(vx, vz, vertexKey);
            const largeHouse = createLargeHouse(vx, vz, vertexKey);
            
            // Hide large house initially
            largeHouse.forEach(mesh => mesh.setEnabled(false));

            houseData.set(vertexKey, {
              small: smallHouse,
              large: largeHouse,
              isLarge: false
            });

            // Make all house parts pickable for clicking
            [...smallHouse, ...largeHouse].forEach(mesh => {
              mesh.metadata = { vertexKey };
            });
          }
        }
      }
    }

    // Click handler
    scene.onPointerDown = () => {
      const pickResult = scene.pick(scene.pointerX, scene.pointerY);

      if (pickResult.hit && pickResult.pickedMesh) {
        const mesh = pickResult.pickedMesh;
        
        // Check if it's a hexagon
        if (mesh.name.startsWith('hex_')) {
          const hexId = mesh.name;

          setClickedHexes((prev) => {
            const newSet = new Set(prev);
            if (newSet.has(hexId)) {
              newSet.delete(hexId);
              // Turn back to red
              const mat = mesh.material as BABYLON.StandardMaterial;
              mat.diffuseColor = new BABYLON.Color3(0.8, 0.1, 0.1);
            } else {
              newSet.add(hexId);
              // Turn green
              const mat = mesh.material as BABYLON.StandardMaterial;
              mat.diffuseColor = new BABYLON.Color3(0.1, 0.8, 0.1);
            }
            return newSet;
          });
        }
        
        // Check if it's a house
        if (mesh.metadata?.vertexKey) {
          const vertexKey = mesh.metadata.vertexKey;
          const data = houseData.get(vertexKey);
          
          if (data) {
            // Toggle between small and large house
            if (data.isLarge) {
              // Switch to small
              data.large.forEach(m => m.setEnabled(false));
              data.small.forEach(m => m.setEnabled(true));
              data.isLarge = false;
            } else {
              // Switch to large
              data.small.forEach(m => m.setEnabled(false));
              data.large.forEach(m => m.setEnabled(true));
              data.isLarge = true;
            }
          }
        }
      }
    };

    // Render loop
    engine.runRenderLoop(() => {
      scene.render();
    });

    // Handle resize
    const handleResize = () => {
      engine.resize();
    };
    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      window.removeEventListener('resize', handleResize);
      scene.dispose();
      engine.dispose();
    };
  }, []);

  return (
    <canvas
      ref={canvasRef}
      style={{
        width: '100%',
        height: '100vh',
        display: 'block',
        outline: 'none',
      }}
    />
  );
};

export default HexBoard;