<template>
  <component :is="resolvedIcon" />
</template>

<script setup lang="ts">
import {
  CheckIcon,
  CircleIcon,
  CrossCircleIcon,
  DashedCircleDenseIcon,
  DisamondFlatIcon,
  InfoIcon,
  WarningIcon,
} from "@alma-tokens/ds-vue";
import { computed } from "vue";

const props = defineProps<{
  role: string;
}>();

const resolvedIcon = computed(() => {
  switch (props.role.trim().toLowerCase()) {
    case "danger":
      return CrossCircleIcon;
    case "warning":
      return WarningIcon;
    case "success":
      return CheckIcon;
    case "info":
      return InfoIcon;
    case "accent":
      return DisamondFlatIcon;
    case "action":
      return CircleIcon;
    case "neutral":
      return DashedCircleDenseIcon;
    default:
      return CircleIcon;
  }
});
</script>
