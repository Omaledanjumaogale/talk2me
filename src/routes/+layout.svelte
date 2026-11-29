<script lang="ts">
  import "@fontsource-variable/manrope";
  import "@fontsource-variable/fraunces";
  import "../app.css";
  import { onMount } from "svelte";

  let { children } = $props();

  onMount(() => {
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => {
        /* Offline support is progressive; the app still works online. */
      });
    }
  });
</script>

<svelte:head>
  <title>Talk2Me — Offline Voice to Text</title>
  <link rel="manifest" href="/manifest.webmanifest" />
</svelte:head>

{@render children()}
