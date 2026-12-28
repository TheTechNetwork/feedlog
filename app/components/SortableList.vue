<script setup lang="ts" generic="T extends object">
import Sortable from 'sortablejs'

const props = defineProps<{ itemKey: keyof T, handle?: string, ghostClass?: string, disabled?: boolean }>()
const emit = defineEmits<{ start: [event: Sortable.SortableEvent], end: [event: Sortable.SortableEvent] }>()
const items = defineModel<T[]>({ required: true })
defineSlots<{ item: (props: { element: T, index: number }) => unknown }>()

const root = useTemplateRef('root')
let sortable: Sortable | undefined
let place: Node | null = null

onMounted(() => {
  sortable = Sortable.create(root.value!, {
    handle: props.handle,
    ghostClass: props.ghostClass,
    disabled: props.disabled,
    onStart(event) {
      place = event.item.nextSibling
      emit('start', event)
    },
    onEnd(event) {
      const { item, from, oldIndex, newIndex } = event
      // Put the row back exactly where Vue rendered it, even when it was dropped
      // in its old position. Vue moves it when the list changes.
      from.insertBefore(item, place)
      if (oldIndex !== undefined && newIndex !== undefined && oldIndex !== newIndex) {
        const next = [...items.value]
        next.splice(newIndex, 0, ...next.splice(oldIndex, 1))
        items.value = next
      }
      emit('end', event)
    },
  })
})
watch(() => props.disabled, value => sortable?.option('disabled', value))
onBeforeUnmount(() => sortable?.destroy())
</script>

<template>
  <div ref="root">
    <template v-for="(element, index) in items" :key="element[itemKey]">
      <slot name="item" :element="element" :index="index" />
    </template>
  </div>
</template>
