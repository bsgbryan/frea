import code from '@/Athenaeum/shaders/compute/Block.wgsl'

import Xenon from "@/Xenon"

const {
  STORAGE,
  COPY_SRC,
  COPY_DST,
} = GPUBufferUsage

export default class Block {
	protected pipeline: GPUComputePipeline

	static init(name: string) {
		Xenon.register(
      `Shape::Block::${name}`,
      [{
        compute: {
          shader: code,
          buffers: [{
            name,
            data: new Float32Array([1, 3, 5]),
            usage: STORAGE | COPY_SRC | COPY_DST,
            reader: {
              data: new Float32Array(3),
              callback: () => console.log('OHAI'),
            },
    			}],
        },
			}],
		)
	}
}
