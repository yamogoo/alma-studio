<template>
  <Select
    ref="selectRef"
    :model-value="selectedRole"
    :items="options"





    :aria-label="label ?? 'Color role'"
    @update:modelValue="onSelectValue"
    @open="onOpen"
    @close="onClose"
  >
    <template #menu-top>
      <TextInput
        ref="customNameInputRef"
        class="tb-semantic-role-select__custom-name-input"
        :model-value="customName"

        placeholder="Enter role name"
        @update:modelValue="onCustomNameInput"
      >
        <template #leading-slot>
          <VariableIcon />
        </template>
        <template v-if="customName?.trim() && currentColor" #trailing-slot>
          <ColorSwatch :color="currentColor" variant="thumbnail" />
        </template>
      </TextInput>
    </template>
    <template v-if="!compact" #trigger-leading="{ option }">
      <VariableIcon v-if="selectedRole === 'custom'" />
      <SemanticRoleIcon
        v-else-if="option"
        :role="String(option.value)"
      />
    </template>
    <template #option-leading="{ option }">
      <SemanticRoleIcon :role="String(option.value)" />
    </template>
    <template #option-trailing="{ option }">
      <ColorSwatch
        v-if="getRoleSwatchColor(String(option.value))"
        :color="getRoleSwatchColor(String(option.value)) ?? '#000000'"
        variant="thumbnail"
      />
    </template>
  </Select>
</template>

<script setup lang="ts">
import {
  computed,
  nextTick,
  onBeforeUnmount,
  ref,
  watch,
  type ComponentPublicInstance,
} from "vue";

import {
  ColorSwatch,
  Select,
  TextInput,
  type SelectOption,
  VariableIcon,
} from "@alma-tokens/ds-vue";

import {isUnassignedColorRole,NO_COLOR_ROLE} from '../colorRole';
import SemanticRoleIcon from "./SemanticRoleIcon.vue";

const props = defineProps<{
  modelValue: string;
  label?: string;
  compact?: boolean;
  currentColor?: string;
  roleSwatchByRole?: Record<string, string>;
}>();

const emit = defineEmits<{
  (e: "update:modelValue", value: string): void;
}>();

const selectRef = ref<ComponentPublicInstance | null>(null);
const customNameInputRef = ref<ComponentPublicInstance | null>(null);
let focusTimeoutIds: number[] = [];

// Role identities are owned by the token editor.
const SEMANTIC_ROLE_OPTIONS = [{value:NO_COLOR_ROLE,label:"None"},...["Accent", "Action", "Neutral", "Danger", "Success", "Warning", "Info"].map(value => ({ value, label: value }))];
const GROUP_DIVIDER_ROLES = new Set(["Action", "Neutral", "Danger", "Info"]);
const nativeRole = computed(() => SEMANTIC_ROLE_OPTIONS.find(option => option.value.toLowerCase() === props.modelValue.trim().toLowerCase()));
const selectedRole = computed(() => nativeRole.value?.value ?? "custom");
const customName = ref(nativeRole.value ? "" : props.modelValue);
watch(() => props.modelValue, value => {
  if (!nativeRole.value) customName.value = value;
});

const options = computed<SelectOption[]>(() => [
  {
    value: "custom",
    label: customName.value.trim() || "Custom",
    hidden: true,
  },
  ...SEMANTIC_ROLE_OPTIONS.map((option) => ({
    value: option.value,
    label: props.compact ? option.label.toLowerCase() : option.label,
    dividerBefore: GROUP_DIVIDER_ROLES.has(option.value),
  })),
]);

function onCustomNameInput(value: string): void {
  customName.value = value;
  emit("update:modelValue", value);
}

function onSelectValue(value: string | number): void {
  if (value === "custom") return;
  customName.value = "";
  emit("update:modelValue", String(value));
}

function getRoleSwatchColor(role: string): string | null {
  if(isUnassignedColorRole(role))return null;
  const color = props.roleSwatchByRole?.[role.toLowerCase()];
  return typeof color === "string" && color.trim() ? color : null;
}

function onOpen(): void {
  if (selectedRole.value !== "custom") {
    clearPendingFocusTimers();
    return;
  }

  scheduleCustomNameInputFocus();
}

function onClose(): void {
  clearPendingFocusTimers();
}

function scheduleCustomNameInputFocus(): void {
  clearPendingFocusTimers();

  void nextTick(() => {
    requestAnimationFrame(() => {
      focusCustomNameInput();
    });
  });

  focusTimeoutIds = [0, 48, 120].map((delayMs) =>
    window.setTimeout(() => {
      focusCustomNameInput();
    }, delayMs),
  );
}

function focusCustomNameInput(): void {
  const inputElement = resolveCustomNameInputElement();
  inputElement?.focus();
}

function clearPendingFocusTimers(): void {
  focusTimeoutIds.forEach((timeoutId) => {
    window.clearTimeout(timeoutId);
  });
  focusTimeoutIds = [];
}

function resolveCustomNameInputElement(): HTMLInputElement | null {
  const inputRoot = customNameInputRef.value?.$el;

  if (inputRoot instanceof HTMLInputElement) {
    return inputRoot;
  }

  if (inputRoot instanceof HTMLElement) {
    const nestedInput = inputRoot.querySelector("input");
    if (nestedInput instanceof HTMLInputElement) {
      return nestedInput;
    }
  }

  const selectRoot = selectRef.value?.$el;
  if (!(selectRoot instanceof HTMLElement)) {
    return null;
  }

  const input = selectRoot.querySelector(
    ".tb-semantic-role-select__custom-name-input input",
  );
  return input instanceof HTMLInputElement ? input : null;
}

onBeforeUnmount(() => {
  clearPendingFocusTimers();
});
</script>

<style scoped lang="scss">
@use "../../../../../../packages/tokens/scss/prefix" as *;

@use "../../../../../../packages/tokens/scss/foundation/_index.scss" as *;

.tb-semantic-role-select__custom-name-input :deep(.#{$prefix}-icon) {
  color: var(--#{$prefix}-color-text-secondary-fg);
}

.tb-semantic-role-select__custom-name-input :deep(svg) {
  width: 16px;
  height: 16px;
  fill: currentColor;
}

.tb-semantic-role-select__custom-name-input {
  width: 100%;
}
</style>
