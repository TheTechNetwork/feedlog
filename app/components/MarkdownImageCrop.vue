<script setup lang="ts">
import Cropper from 'cropperjs'
import { Maximize2, Minimize2, Trash2, Upload, X } from '@lucide/vue'
import { Dialog, DialogContent, DialogTitle, DialogFooter } from './ui/dialog'
import { Button } from './ui/button'
import { resolveEditorLocale } from '~/lib/markdown-editor-ui'
const props = defineProps<{ language?: string }>()
const emit = defineEmits<{ cancel: [], restoreFocus: [], apply: [file: File] }>()
const { t } = useI18n()
const explicitLocale = computed(() => resolveEditorLocale(props.language))
const tr = (key: string) => (explicitLocale.value ? t(key, {}, { locale: explicitLocale.value }) : t(key))
const input = ref<HTMLInputElement>()
const image = ref<HTMLImageElement>()
const selectionId = `fdl-crop-${useId()}`
const source = ref('')
const ready = ref(false), error = ref(false), exporting = ref(false)
const fullscreen = ref(false)
const offset = ref({ x: 0, y: 0 })
let cropper: Cropper | undefined
let file: File | undefined
let disposed = false
let drag: { x: number, y: number, left: number, top: number } | undefined
function focusChoose(event: Event) { event.preventDefault(); nextTick(() => input.value?.parentElement?.querySelector<HTMLButtonElement>('.fdl-crop-choose')?.focus()) }
const template = `<cropper-canvas background>
  <cropper-image scalable zoom-around-center min-fit="contain"></cropper-image>
  <cropper-shade hidden></cropper-shade>
  <cropper-handle action="select" plain></cropper-handle>
  <cropper-selection id="${selectionId}" movable resizable>
    <cropper-grid role="grid" bordered covered></cropper-grid>
    <cropper-crosshair centered></cropper-crosshair>
    <cropper-handle action="move" theme-color="rgba(255, 255, 255, 0.1)"></cropper-handle>
    ${['n', 'e', 's', 'w', 'ne', 'nw', 'se', 'sw'].map(side => `<cropper-handle action="${side}-resize"></cropper-handle>`).join('')}
  </cropper-selection>
</cropper-canvas>`
async function initialize() {
  cropper?.destroy(); cropper = undefined; ready.value = false
  if (!image.value || !source.value) return
  const current = cropper = new Cropper(image.value, { template })
  const canvas = current.getCropperCanvas()!, picture = current.getCropperImage()!, selection = current.getCropperSelection()!
  try { await picture.$ready() }
  catch { return } // The <img> reports the error.
  if (cropper !== current) return
  // Keep the selection on the visible part of the image, also after zooming.
  const limit = () => {
    const outer = canvas.getBoundingClientRect(), inner = picture.getBoundingClientRect()
    const insets = [inner.top - outer.top, outer.right - inner.right, outer.bottom - inner.bottom, inner.left - outer.left].map(value => Math.max(0, value))
    selection.minInset = insets.map(value => `${value}px`).join(' ')
    return { x: insets[3]!, y: insets[0]!, width: outer.width - insets[1]! - insets[3]!, height: outer.height - insets[0]! - insets[2]! }
  }
  const area = limit()
  selection.$change(area.x + area.width * 0.1, area.y + area.height * 0.1, area.width * 0.8, area.height * 0.8)
  picture.addEventListener('transform', () => requestAnimationFrame(() => { if (cropper === current) limit() }))
  ready.value = true
}
function reset() {
  cropper?.destroy(); cropper = undefined
  if (source.value) URL.revokeObjectURL(source.value)
  source.value = ''; ready.value = false; error.value = false; file = undefined
  if (input.value) input.value.value = ''
}
function select(event: Event) {
  const next = (event.target as HTMLInputElement).files?.[0]
  if (!next) return
  reset(); file = next; source.value = URL.createObjectURL(next)
  nextTick(initialize)
}
function remove() { reset(); nextTick(() => input.value?.parentElement?.querySelector<HTMLButtonElement>('.fdl-crop-choose')?.focus()) }
async function apply() {
  if (!cropper || !file || !ready.value || exporting.value) return
  exporting.value = true
  const name = file.name.replace(/\.[^.]+$/, '') + '.png'
  try {
    const selection = cropper.getCropperSelection()!
    // Export at the image's own resolution, not at the size shown on screen.
    const scale = cropper.getCropperImage()!.$getTransform()[0]!
    const canvas = await selection.$toCanvas({ width: Math.max(1, Math.round(selection.width / scale)) })
    const blob = await new Promise<Blob | null>(resolve => canvas.toBlob(resolve, 'image/png'))
    if (disposed) return
    if (blob) emit('apply', new File([blob], name, { type: 'image/png' }))
    else error.value = true
  }
  catch { error.value = true }
  finally { exporting.value = false }
}
function startDrag(event: PointerEvent) {
  if (fullscreen.value || (event.target as Element).closest('button')) return
  ;(event.currentTarget as HTMLElement).setPointerCapture(event.pointerId)
  drag = { x: event.clientX, y: event.clientY, left: offset.value.x, top: offset.value.y }
}
function moveDrag(event: PointerEvent) {
  if (!drag) return
  offset.value = { x: drag.left + event.clientX - drag.x, y: drag.top + event.clientY - drag.y }
}
watch(fullscreen, () => nextTick(initialize))
onBeforeUnmount(() => { disposed = true; reset() })
</script>
<template>
  <Dialog :open="true" @update:open="value => { if (!value) emit('cancel') }">
    <DialogContent class="fdl-crop-dialog" :class="{ 'fdl-crop-fullscreen': fullscreen }" :style="fullscreen ? undefined : { marginLeft: `${offset.x}px`, marginTop: `${offset.y}px` }" :show-close-button="false" :aria-describedby="undefined" @open-auto-focus="focusChoose" @close-auto-focus="event => { event.preventDefault(); emit('restoreFocus') }">
      <header class="fdl-crop-header" @pointerdown="startDrag" @pointermove="moveDrag" @pointerup="drag = undefined" @pointercancel="drag = undefined">
        <DialogTitle>{{ tr('markdownEditor.cropAndUpload') }}</DialogTitle>
        <div><Button type="button" variant="ghost" size="icon-sm" :aria-label="fullscreen ? tr('markdownEditor.restore') : tr('markdownEditor.expand')" @click="fullscreen = !fullscreen"><component :is="fullscreen ? Minimize2 : Maximize2" :size="16" /></Button><Button type="button" variant="ghost" size="icon-sm" :aria-label="tr('markdownEditor.close')" @click="emit('cancel')"><X :size="18" /></Button></div>
      </header>
      <div class="fdl-crop-content">
        <div class="fdl-crop-workspace">
          <div class="fdl-crop-main">
            <template v-if="source"><img ref="image" :src="source" alt="" @error="error = true"><Button type="button" variant="secondary" size="icon-sm" class="fdl-crop-remove" :aria-label="tr('markdownEditor.removeImage')" @click="remove"><Trash2 :size="16" /></Button></template>
            <button v-else class="fdl-crop-choose" type="button" :aria-label="tr('markdownEditor.chooseImage')" @click="input?.click()"><Upload :size="40" aria-hidden="true" /></button>
          </div>
          <div class="fdl-crop-preview-pane" :aria-label="tr('markdownEditor.cropPreview')"><div class="fdl-crop-preview"><component :is="'cropper-viewer'" v-if="ready" :selection="`#${selectionId}`" /></div></div>
        </div>
        <p v-if="error" role="alert">{{ tr('markdownEditor.cropError') }}</p>
        <DialogFooter class="fdl-crop-footer"><Button type="button" variant="outline" @click="emit('cancel')">{{ tr('markdownEditor.cancel') }}</Button><Button type="button" :disabled="!ready || exporting || error" @click="apply">{{ tr('markdownEditor.upload') }}</Button></DialogFooter>
        <input ref="input" type="file" accept="image/*" hidden @change="select">
      </div>
    </DialogContent>
  </Dialog>
</template>
