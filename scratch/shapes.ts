import MainCamera                         from "@/Athenaeum/components/MainCamera"
import Update_Camera_and_Target_Positions from "@/Athenaeum/systems/Update_Camera_and_Target_Positions"

import Block from "@/Athenaeum/shapes/Block"
import Xenon from "@/Xenon"

import Eunomia from "@/Eunomia"
import Legion  from "@/Legion"

await Eunomia.init()

const camera = Legion.add_entity()

Legion.add_system(new Update_Camera_and_Target_Positions())
Legion.add_component(camera, new MainCamera(0, .15, -1.5))

console.info('Frank', await Block.init('Frank', Xenon.device))
