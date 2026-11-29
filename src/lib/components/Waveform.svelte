<script lang="ts">
  let { level = 0, active = false, bars = 18, compact = false } = $props();
  const heights = [0.2, 0.34, 0.5, 0.72, 0.92, 0.68, 0.94, 0.62, 0.8, 0.48, 0.7, 0.38, 0.56, 0.3, 0.44, 0.22, 0.32, 0.18];
</script>

<div class={`waveform ${active ? "is-active" : ""} ${compact ? "is-compact" : ""}`} aria-hidden="true">
  {#each Array.from({ length: bars }) as _, index}
    {@const base = heights[index % heights.length]}
    {@const motion = active ? 0.35 + level * 1.9 * base + Math.abs(Math.sin(Date.now() / 240 + index * 0.72)) * 0.4 : 0.18 + base * 0.18}
    <span class="wave-bar" style={`height: ${Math.min(1, motion) * 100}%; animation-delay: ${index * 55}ms`}></span>
  {/each}
</div>
