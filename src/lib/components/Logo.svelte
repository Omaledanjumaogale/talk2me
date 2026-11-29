<script lang="ts">
  let { size = 40, wordmark = true, className = "" } = $props();
</script>

<span class={`logo ${className}`} aria-label="Talk2Me">
  <img src="/logo-mark.svg" width={size} height={size} alt="" class={`logo-mark ${className}`} draggable="false" />
  {#if wordmark}
    <span class="logo-word" aria-hidden="true">talk<span>2</span>me</span>
  {/if}
</span>
