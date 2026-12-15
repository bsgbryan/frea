import Eunomia from "@/Eunomia"
import Legion  from "@/Legion"

import ColoredPoint from "@/Athenaeum/materials/ColoredPoint"
import Color        from "@/Athenaeum/Color"

import MainCamera from "@/Athenaeum/components/MainCamera"

import Update_Camera_and_Target_Positions from "@/Athenaeum/systems/Update_Camera_and_Target_Positions"

import Cube from "@/Athenaeum/shapes/Cube"
import Xenon from "@/Xenon"

await Eunomia.init()

new ColoredPoint(Color.from_html_rgb(255, 192, 64), .5).apply_to({
  vertices: new Float32Array([-1, 0, 0]),
})

new ColoredPoint(Color.from_html_rgb(255, 64, 192), .5).apply_to({
  vertices: new Float32Array([0, -1, 0]),
})

new ColoredPoint(Color.from_html_rgb(64, 192, 255), .5).apply_to({
  vertices: new Float32Array([0, 0, -1])
})

const camera = Legion.add_entity()

Legion.add_system(new Update_Camera_and_Target_Positions())
Legion.add_component(camera, new MainCamera(0, .15, -1.5))

if (Xenon.device) Xenon.register(Cube())
