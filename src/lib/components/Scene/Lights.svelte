<script>
  import { T } from '@threlte/core'

  // Light and shadows are baked into the room's textures and vertex colours in
  // Blender, stored at half brightness. A flat white ambient light shows them
  // as they are: PI cancels three.js' diffuse term, 2 undoes the half
  // brightness, and 1.19 matches the +0.25 exposure used in Blender.
  const BAKED_LIGHT_INTENSITY = Math.PI * 2 * 1.19
</script>

<T.AmbientLight intensity={BAKED_LIGHT_INTENSITY} color="#ffffff" />
