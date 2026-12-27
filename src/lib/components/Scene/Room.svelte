<script lang="ts">
	import { T, useLoader } from '@threlte/core';
	import { useGltfAnimations, interactivity, useDraco } from '@threlte/extras';
	import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
	import { finishSceneLoading, updateSceneProgress } from '$lib/stores/loading';
	import { activeHotspot, showAllHotspots } from '$lib/stores/hotspots';
	import { HOTSPOTS } from '$lib/config/hotspots';
	import Hotspots from './Hotspots.svelte';
	import monitorPicture from '$lib/images/monitor.webp';
	import { ROOM_POSITION, ROOM_TURN } from '$lib/config/room';
	import { resumePaper } from '$lib/stores/story';
	import { stage } from '$lib/stage.svelte';
	import { createEventDispatcher } from 'svelte';
	import {
		Box3,
		BoxGeometry,
		DoubleSide,
		Float32BufferAttribute,
		SRGBColorSpace,
		TextureLoader,
		Vector3,
		type AnimationAction,
		type Intersection,
		Mesh,
		type Object3D,
		Color,
		MeshBasicMaterial,
		MeshStandardMaterial,
		LoopRepeat
	} from 'three';

	const dispatch = createEventDispatcher();

	/** Adds the tooltips, once the camera has pulled back from the poster. */
	export let tooltips = false;

	// Configuration: Map object names to page routes
	const INTERACTIVE_OBJECTS: Record<string, string> = {
		screen: 'projects',
		books: 'research',
		hitbox_experience: 'experience',
		hitbox_tech: 'tech',
		hitbox_education: 'education',
		hitbox_projects: 'projects'
	};

	// Configuration: Map object names to special actions
	const SPECIAL_ACTIONS: Record<string, string> = {
		nataraj: 'rotate_nataraj',
		printer: 'print_resume', // Will match any object with 'printer' in name
		cat: 'meow',
		welcomemat: 'reset_view',
		chair: 'rotate_chair',
		bag: 'rotate_bag',
		guitar: 'rotate_guitar',
		cup: 'rotate_cup',
		neon: 'recolor',
		speakers: 'play_beat',
		google_home: 'say_namaste',
		worldmap: 'show_nepal'
	};

	// Configuration: Map special actions to page routes (for objects that need both animation AND navigation)
	const SPECIAL_ACTION_PAGES: Record<string, string> = {
		nataraj: 'research',
		guitar: 'hobby'
	};

	// Only the clickable object the visitor is pointing at reacts, never the ones behind it
	interactivity({
		filter: (hits) => {
			const interactive = hits.filter((hit) => hit.object.userData.isInteractive);
			const first = interactive[0];
			if (!first) return [];
			if (!first.object.userData.wordBounds) return [first];
			return [pickWord(interactive.filter((hit) => hit.object.userData.wordBounds))];
		}
	});

	// The wall words cross like a crossword, so their click boxes overlap. Pick the word whose
	// letters are under the pointer, and give a shared letter to the shorter word.
	function pickWord(hits: Intersection[]) {
		const rank = (hit: Intersection) => {
			const bounds: Box3 = hit.object.userData.wordBounds;
			const size = bounds.getSize(new Vector3());
			const { x, y } = $gltf!.scene.worldToLocal(hit.point.clone());
			const onLetters =
				x >= bounds.min.x && x <= bounds.max.x && y >= bounds.min.y && y <= bounds.max.y;
			return (onLetters ? 0 : 100) + Math.max(size.x, size.y);
		};
		return hits.reduce((best, hit) => (rank(hit) < rank(best) ? hit : best));
	}

	// Setup Draco loader for compressed models
	const dracoLoader = useDraco('https://www.gstatic.com/draco/versioned/decoders/1.5.6/');

	function buildSceneGraph(scene: Object3D) {
		const nodes: Record<string, Object3D> = {};
		const materials: Record<string, MeshStandardMaterial> = {};

		scene.traverse((object) => {
			if (object.name) nodes[object.name] = object;

			if ((object as Mesh).isMesh) {
				const meshMaterial = (object as Mesh).material;
				const meshMaterials = Array.isArray(meshMaterial) ? meshMaterial : [meshMaterial];

				meshMaterials.forEach((material) => {
					if (material.name) materials[material.name] = material as MeshStandardMaterial;
				});
			}
		});

		return { nodes, materials };
	}

	// Load 3D model
	const gltfLoader = useLoader(GLTFLoader, {
		extend(loader) {
			loader.setDRACOLoader(dracoLoader);
		}
	});
	const gltf = gltfLoader.load('/models/isometric_room_002.glb', {
		onProgress: (event) => updateSceneProgress(event.loaded, event.total),
		transform: (result) => ({ ...result, ...buildSceneGraph(result.scene) })
	});
	const { actions } = useGltfAnimations(gltf);

	// Hotspot key -> tagged object, so tooltips can trigger the same action as a click
	const hotspotObjects: Record<string, Object3D> = {};

	// Helper: Tag all mesh children of an object as interactive
	function tagObjectAsInteractive(object: Object3D, userData: Record<string, any>) {
		// Hitboxes are invisible click areas around a visible word
		if (object.name.toLowerCase().startsWith('hitbox')) {
			const word = object.parent?.getObjectByName(object.name.replace(/^hitbox_?/i, ''));
			if (word) {
				word.updateMatrix();
				const bounds = new Box3();
				word.traverse((child) => {
					const mesh = child as Mesh;
					if (!mesh.isMesh) return;
					mesh.geometry.computeBoundingBox();
					bounds.union(mesh.geometry.boundingBox!.clone().applyMatrix4(mesh.matrix));
				});
				userData = { ...userData, wordBounds: bounds };
				object.traverse((child) => {
					if ((child as Mesh).isMesh) child.visible = false;
				});
			} else {
				console.warn(`Could not find the word for hitbox '${object.name}'`);
			}
		}

		object.traverse((child) => {
			if ((child as Mesh).isMesh) {
				Object.assign(child.userData, { ...userData, isInteractive: true, rootObject: object });
			}
		});
		if (userData.hotspot) hotspotObjects[userData.hotspot] = object;
	}

	/** Puts the picture of sisir's real screen on the monitor. */
	function showOnScreen(screen: Mesh, scene: Object3D) {
		scene.updateWorldMatrix(true, true);
		const toScene = scene.matrixWorld.clone().invert().multiply(screen.matrixWorld);
		const position = screen.geometry.getAttribute('position');
		const points = Array.from({ length: position.count }, (_, i) =>
			new Vector3().fromBufferAttribute(position, i).applyMatrix4(toScene)
		);
		const { min, max } = new Box3().setFromPoints(points);
		// The monitor faces +x, so the picture runs from high z to low z
		const uv = points.flatMap(({ y, z }) => [
			(max.z - z) / (max.z - min.z),
			(y - min.y) / (max.y - min.y)
		]);
		screen.geometry.setAttribute('uv', new Float32BufferAttribute(uv, 2));
		const map = new TextureLoader().load(monitorPicture);
		map.colorSpace = SRGBColorSpace;
		map.anisotropy = 8;
		screen.material = new MeshStandardMaterial({ map, roughness: 1, side: DoubleSide });
	}

	/** Adds an invisible box around an object that is too thin to click or tap. */
	function addClickArea(object: Object3D, margin: number) {
		const area = `${object.name}_area`;
		if (object.getObjectByName(area)) return;
		object.updateWorldMatrix(true, true);
		const toObject = object.matrixWorld.clone().invert();
		const bounds = new Box3();
		object.traverse((child) => {
			const mesh = child as Mesh;
			if (!mesh.isMesh) return;
			mesh.geometry.computeBoundingBox();
			bounds.union(
				mesh.geometry.boundingBox!.clone().applyMatrix4(toObject.clone().multiply(mesh.matrixWorld))
			);
		});
		const scale = object.getWorldScale(new Vector3());
		bounds.expandByVector(new Vector3().setScalar(margin).divide(scale));
		const size = bounds.getSize(new Vector3());
		const box = new Mesh(new BoxGeometry(size.x, size.y, size.z));
		box.name = area;
		box.visible = false;
		bounds.getCenter(box.position);
		object.add(box);
	}

	// Reactive: Tag interactive objects when model loads
	$: if ($gltf) {
		finishSceneLoading();
		// Helper to find object with loose matching
		const findObject = (name: string) => {
			// 1. Try exact match
			let found = $gltf.scene.getObjectByName(name);

			// 2. Try case-insensitive match
			if (!found) {
				$gltf.scene.traverse((child) => {
					if (!found && child.name.toLowerCase() === name.toLowerCase()) {
						found = child;
					}
				});
			}

			// 3. Try partial match (useful if name is like "Printer_Mesh" or "printer.001")
			if (!found) {
				$gltf.scene.traverse((child) => {
					if (!found && child.name.toLowerCase().includes(name.toLowerCase())) {
						found = child;
					}
				});
			}

			return found;
		};

		// Tag special action objects FIRST (so they take priority)
		Object.entries(SPECIAL_ACTIONS).forEach(([name, action]) => {
			let object = findObject(name);

			// Fallback: If searching for "printer", try to find the FIRST object with "printer" or "print" in the name
			if (!object && name === 'printer') {
				$gltf.scene.traverse((child) => {
					if (
						!object &&
						(child.name.toLowerCase().includes('printer') ||
							child.name.toLowerCase().includes('print'))
					) {
						console.log(`Fallback found for printer: ${child.name}`);
						object = child;
						// Important: Don't break out, just set object once and the !object check will prevent duplicates
					}
				});
			}

			if (object) {
				console.log(`Found special object: ${object.name} (searched for ${name}), tagging...`);

				if (name === 'neon') addClickArea(object, 0.03);

				// Check if this object also has a target page
				const targetPage = SPECIAL_ACTION_PAGES[name];

				tagObjectAsInteractive(object, {
					specialAction: action,
					objectName: name,
					hotspot: name in HOTSPOTS ? name : name === 'worldmap' ? 'nepal' : undefined,
					...(targetPage && { targetPage })
				});
			} else {
				console.warn(`Special action object not found: ${name}`);
			}
		});

		// Tag page navigation objects (skip if already tagged by special actions)
		Object.entries(INTERACTIVE_OBJECTS).forEach(([name, page]) => {
			const object = findObject(name);
			if (object) {
				// Check if this object was already tagged by special actions - if so, skip
				let alreadyTagged = false;
				object.traverse((child) => {
					if ((child as Mesh).isMesh && (child as Mesh).userData.specialAction) {
						alreadyTagged = true;
					}
				});

				if (!alreadyTagged) {
					tagObjectAsInteractive(object, {
						targetPage: page,
						hotspot: name.replace('hitbox_', '')
					});
				}
			} else {
				console.warn(`Interactive object not found: ${name}`);
			}
		});

		const screen = findObject('screen') as Mesh | undefined;
		if (screen) showOnScreen(screen, $gltf.scene);

		// The sides of the wall's wooden slats show through the map and the poster as thin
		// lines when they are seen edge-on. This pushes such steep faces back.
		findObject('wall_wood')?.traverse((child) => {
			const mesh = child as Mesh;
			if (!mesh.isMesh) return;
			const wood = (mesh.material as MeshStandardMaterial).clone();
			wood.polygonOffset = true;
			wood.polygonOffsetFactor = 2;
			wood.polygonOffsetUnits = 2;
			mesh.material = wood;
		});
	}

	// Scrolling to the end of the page feeds the resume out of the printer
	$: feedPaper($actions['Cube_0.040Action'], $resumePaper);

	function feedPaper(action: AnimationAction | undefined, amount: number) {
		if (!action || stage.mode === 'room') return;
		if (amount === 0 && !action.isRunning() && !action.paused) return;
		action.play();
		action.paused = true;
		action.time = amount * action.getClip().duration * 0.999;
	}

	const NEON_COLORS = [0x3df5ff, 0x7dff5a, 0xffd23d, 0xa56bff, 0xff4fa3];
	let neonColor = 0;

	function recolor(root: Object3D) {
		const color = new Color(NEON_COLORS[neonColor++ % NEON_COLORS.length]);
		root.traverse((child) => {
			const mesh = child as Mesh;
			if (!mesh.isMesh) return;
			mesh.material = new MeshBasicMaterial({ color, toneMapped: false });
		});
	}

	// Helper: Rotate around world Y axis (floor plane)
	function animateRotation(object: Object3D, duration: number = 1000, onComplete?: () => void) {
		const startTime = performance.now();
		let lastProgress = 0;
		const axis = new Vector3(0, 1, 0); // World Up (Floor Plane Normal)

		function update(currentTime: number) {
			const elapsed = currentTime - startTime;
			const progress = Math.min(elapsed / duration, 1);

			// Easing (easeInOutQuad)
			const ease =
				progress < 0.5 ? 2 * progress * progress : 1 - Math.pow(-2 * progress + 2, 2) / 2;

			const delta = (ease - lastProgress) * Math.PI * 2;
			object.rotateOnWorldAxis(axis, delta);
			lastProgress = ease;

			if (progress < 1) {
				requestAnimationFrame(update);
			} else {
				if (onComplete) onComplete();
			}
		}

		requestAnimationFrame(update);
	}

	// Touch has no hover, so the first tap shows the tooltip and the second one opens it
	let lastPointerType = 'mouse';

	function handleClick(event: any) {
		// Dragging the room around is not a click
		if (event.delta > 6) return;
		const { hotspot } = event.object.userData;
		if (hotspot && lastPointerType === 'touch' && $activeHotspot !== hotspot) {
			$activeHotspot = hotspot;
			return;
		}
		activate(event.object);
	}

	function handlePointerMove(event: any) {
		if (event.nativeEvent.pointerType === 'touch') return;
		const { hotspot } = event.object.userData;
		$activeHotspot = hotspot ?? null;
		document.body.style.cursor = 'pointer';
	}

	function handlePointerLeave(event: any) {
		document.body.style.cursor = '';
		if (event.nativeEvent.pointerType !== 'touch') $activeHotspot = null;
	}

	function selectHotspot(key: string) {
		let mesh: Object3D | undefined;
		hotspotObjects[key]?.traverse((child) => {
			if (!mesh && (child as Mesh).isMesh) mesh = child;
		});
		if (mesh) activate(mesh);
	}

	// Run the action of an interactive object
	function activate(object: Object3D) {
		const { targetPage, specialAction, objectName, rootObject } = object.userData;
		if (targetPage || specialAction) {
			$activeHotspot = null;
			$showAllHotspots = false;
		}

		// Use the root object for animations if available, otherwise fallback to the clicked mesh
		const targetObject = rootObject || object;

		const performNavigation = () => {
			if (targetPage) {
				console.log('Navigating to:', targetPage);
				dispatch('objectClick', { page: targetPage });
			}
		};

		if (specialAction) {
			console.log('Triggering action:', specialAction, 'from:', objectName);

			// Handle animations locally
			if (specialAction === 'print_resume' && $actions) {
				// Prevent multiple clicks while animation is playing
				if (targetObject.userData.isPrinting) {
					console.log('Printer animation already in progress, ignoring click');
					return;
				}
				targetObject.userData.isPrinting = true;

				console.log('Available animations:', Object.keys($actions));

				// Find animation that contains 'printer', 'print', or 'Cube_0.040'
				const printerAnim = Object.keys($actions).find((key) => {
					const k = key.toLowerCase();
					return (
						k.includes('printer') ||
						k.includes('print') ||
						(k.includes('cube') && k.includes('040'))
					);
				});

				if (printerAnim) {
					console.log('Playing animation:', printerAnim);
					const action = $actions[printerAnim];

					if (action) {
						action.reset();
						// Play once then stop
						action.setLoop(LoopRepeat, 1);
						action.clampWhenFinished = true;
						action.play();

						// Get mixer from the action itself to avoid store issues
						const mixer = action.getMixer();

						// Wait for animation to finish before triggering the action
						const onFinished = (e: any) => {
							// Check if the finished action is the one we played
							if (e.action === action) {
								console.log('Printer animation finished, triggering resume...');
								mixer.removeEventListener('finished', onFinished);
								targetObject.userData.isPrinting = false;
								dispatch('specialAction', { action: specialAction, objectName });
							}
						};
						mixer.addEventListener('finished', onFinished);
					} else {
						// Should not happen if printerAnim is found, but safety first
						targetObject.userData.isPrinting = false;
						dispatch('specialAction', { action: specialAction, objectName });
					}
				} else {
					console.warn('Printer animation not found');
					// If no animation, trigger immediately
					targetObject.userData.isPrinting = false;
					dispatch('specialAction', { action: specialAction, objectName });
				}
				performNavigation();
			} else if (specialAction === 'recolor') {
				recolor(targetObject);
				dispatch('specialAction', { action: specialAction, objectName });
			} else if (specialAction.startsWith('rotate_')) {
				// Rotate object 360 degrees on World Y axis (floor plane)

				// Prevent multiple rotations if already rotating
				if (targetObject.userData.isRotating) return;
				targetObject.userData.isRotating = true;

				// Determine rotation duration based on object
				// nataraj and guitar: 500ms (0.5 seconds)
				// others: 1000ms (1 second)
				const duration = objectName === 'nataraj' || objectName === 'guitar' ? 500 : 1000;

				const onFinish = () => {
					targetObject.userData.isRotating = false;
					performNavigation();
				};

				// If there is a target page, wait for rotation to finish before navigating
				if (targetPage) {
					animateRotation(targetObject, duration, onFinish);
				} else {
					animateRotation(targetObject, duration, () => {
						targetObject.userData.isRotating = false;
					});
					performNavigation();
				}
				dispatch('specialAction', { action: specialAction, objectName });
			} else {
				performNavigation();
				dispatch('specialAction', { action: specialAction, objectName });
			}
		} else {
			// No special action, just navigate immediately
			performNavigation();
		}
	}
</script>

<svelte:window on:pointerdown|capture={(event) => (lastPointerType = event.pointerType)} />

{#if $gltf}
	<T
		is={$gltf.scene}
		position={ROOM_POSITION.toArray()}
		rotation={[0, ROOM_TURN, 0]}
		onclick={handleClick}
		onpointermove={handlePointerMove}
		onpointerleave={handlePointerLeave}
		onpointermissed={() => ($activeHotspot = null)}
	>
		{#if tooltips}
			<Hotspots scene={$gltf.scene} onselect={selectHotspot} />
		{/if}
	</T>
{/if}
