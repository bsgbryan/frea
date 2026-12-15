import Xenon from "@/Xenon"

export const colors = {
  clear: { r: 0.2, g: 0.247, b: 0.314, a: 0.0 }
}

export const attachment = {
  color: (): GPURenderPassColorAttachment[] => Xenon.color_attachment,
  depth_stencil: () => Xenon.depth_stencil,
}