<script setup lang="ts">
import {Button, Dialog, Input, Inline, Stack, Switch, Tabs} from '../src'
const panels=[{value:'files',label:'Files'},{value:'details',label:'Details'}]
</script>

<template>
  <main>
    <h1>Reference workspaces</h1>
    <section aria-label="Developer tools">
      <Stack>
        <Tabs label="Inspector" model-value="files" :items="panels">
          <template #files>Project files</template>
          <template #details>File details</template>
        </Tabs>
        <Inline><Input aria-label="Find file"/><Button>Search</Button></Inline>
      </Stack>
    </section>
    <section aria-label="Mobile">
      <Dialog title="Sign in">
        <template #trigger><Button>Open account</Button></template>
        <Stack><Input aria-label="Email"/><Button>Continue</Button></Stack>
      </Dialog>
    </section>
    <section aria-label="HMI">
      <Stack><Switch label="Power"/><Button size="lg">Stop</Button></Stack>
    </section>
  </main>
</template>
