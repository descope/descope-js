<!-- eslint-disable vue/multi-word-component-names -->
<template>
  <div class="outbound-applications-wrapper">
    <h1>Outbound Applications</h1>
    <OutboundApplications widget-id="outbound-applications-widget" />
  </div>
</template>

<script setup>
import { OutboundApplications } from '../../src';
</script>

<style>
.outbound-applications-wrapper {
  margin: 20px;
}
</style>
