import { ColophonBack, ColophonFront } from "@/components/scenes/Colophon";
import { Gemma } from "@/components/scenes/Gemma";
import { Markey } from "@/components/scenes/Markey";
import { Night } from "@/components/scenes/Night";
import { OvertureBack, OvertureFront } from "@/components/scenes/Overture";
import { Pluribus } from "@/components/scenes/Pluribus";
import { Railway } from "@/components/scenes/Railway";
import { Unlearning } from "@/components/scenes/Unlearning";
import { Wheel } from "@/components/scenes/Wheel";
import { Fixtures } from "@/components/stage/Fixtures";
import { Stage } from "@/components/stage/Stage";

export default function Page() {
  return (
    <Stage overlay={<Fixtures />}>
      <OvertureBack />
      <Night>
        <Pluribus />
        <Gemma />
        <Railway />
      </Night>
      <OvertureFront />
      <Unlearning />
      <Markey />
      <ColophonBack />
      <Wheel />
      <ColophonFront />
    </Stage>
  );
}
