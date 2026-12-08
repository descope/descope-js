<template>
  <div>
    <descope-inbound-applications-widget
      :project-id="projectId"
      :base-url="baseUrl"
      :base-static-url="baseStaticUrl"
      :base-cdn-url="baseCdnUrl"
      :theme.attr="theme"
      :locale.attr="locale"
      :debug.attr="debug"
      :widget-id="widgetId"
      :style-id="styleId"
      @ready="onReady"
      @revoke="onRevoke"
    />
  </div>
</template>

<script setup lang="ts">
import '@descope/inbound-applications-widget';
import { useOptions } from './hooks';

defineProps({
  widgetId: {
    type: String,
    required: true,
  },
  theme: {
    type: String,
  },
  locale: {
    type: String,
  },
  styleId: {
    type: String,
  },
  debug: {
    type: Boolean,
  },
});

const emit = defineEmits<{
  (e: 'ready', payload: CustomEvent<Record<string, never>>): void;
  (
    e: 'revoke',
    payload: CustomEvent<{ appId: string; appIds: string[] }>,
  ): void;
}>();

const { projectId, baseUrl, baseStaticUrl, baseCdnUrl } = useOptions();

const onReady = (e: CustomEvent<Record<string, never>>) => emit('ready', e);
const onRevoke = (e: CustomEvent<{ appId: string; appIds: string[] }>) =>
  emit('revoke', e);
</script>
