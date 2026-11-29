<script lang="ts">
  import { Check, CircleAlert, Info, X } from "lucide-svelte";
  import type { ToastMessage } from "$lib/types";
  let { toasts = [], onDismiss }: { toasts: ToastMessage[]; onDismiss: (id: number) => void } = $props();
</script>

<div class="toast-stack" aria-live="polite" aria-atomic="false">
  {#each toasts as toast (toast.id)}
    <div class={`toast toast-${toast.tone ?? "default"}`}>
      <span class="toast-icon">
        {#if toast.tone === "success"}<Check size={16} />{:else if toast.tone === "error"}<CircleAlert size={16} />{:else}<Info size={16} />{/if}
      </span>
      <span class="toast-copy">
        <strong>{toast.title}</strong>
        {#if toast.detail}<small>{toast.detail}</small>{/if}
      </span>
      <button onclick={() => onDismiss(toast.id)} aria-label="Dismiss notification"><X size={14} /></button>
    </div>
  {/each}
</div>
