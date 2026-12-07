<script setup>
import { computed } from "vue";
import { renderMarkdown } from "./markdown.js";

const props = defineProps({
  content: { type: String, default: "" },
  fenceTeach: { type: String, default: "" },
  fenceBadgeLabel: { type: String, default: "" },
  postAddBadge: { type: String, default: "" },
  postAddTeach: { type: String, default: "" },
  packChangeBadge: { type: String, default: "" },
  packChangeTeach: { type: String, default: "" },
  packChangeBeforeK: { type: String, default: "" },
  packChangeAfterK: { type: String, default: "" },
});

const html = computed(() =>
  renderMarkdown(props.content, {
    fenceTeach: props.fenceTeach,
    fenceBadgeLabel: props.fenceBadgeLabel,
    postAddBadge: props.postAddBadge,
    postAddTeach: props.postAddTeach,
    packChangeBadge: props.packChangeBadge,
    packChangeTeach: props.packChangeTeach,
    packChangeBeforeK: props.packChangeBeforeK,
    packChangeAfterK: props.packChangeAfterK,
  }),
);
</script>

<template>
  <div class="md-body" v-html="html" />
</template>

<style src="./md-body.css"></style>
<style src="./inv-teach.css"></style>
