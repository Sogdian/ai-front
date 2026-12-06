import { Composition, Folder, Still } from "remotion";
import { Clip1Loop, ForInCard1 } from "./forIn/Clip1Loop";
import { Clip2Order, ForInCard2 } from "./forIn/Clip2Order";
import { Clip3Integer, ForInCard3 } from "./forIn/Clip3Integer";
import {
  FOR_IN_DEVTOOLS_FRAMES,
  ForInDevtools,
} from "./devtools/ForInDevtools";
import { FOR_IN_LOOP_3D_FRAMES, ForInLoop3D } from "./forIn3d/Loop3D";
import { USER_KEY_3D_FRAMES, UserKey3D } from "./forIn3d/UserKey3D";
import { FOR_IN_01_FRAMES, ForIn01 } from "./playbook/ForIn01";

export const RemotionRoot: React.FC = () => {
  return (
    <>
      <Folder name="jsplaybook">
        <Composition
          id="jsPlaybook-01-ForIn"
          component={ForIn01}
          durationInFrames={FOR_IN_01_FRAMES}
          fps={30}
          width={1920}
          height={1080}
        />
      </Folder>
      <Folder name="devtools">
        <Composition
          id="ForIn1-Devtools"
          component={ForInDevtools}
          durationInFrames={FOR_IN_DEVTOOLS_FRAMES}
          fps={30}
          width={1920}
          height={1080}
        />
      </Folder>
      <Folder name="for-in-3d">
        <Composition
          id="ForIn1-Loop3D"
          component={ForInLoop3D}
          durationInFrames={FOR_IN_LOOP_3D_FRAMES}
          fps={30}
          width={1920}
          height={1080}
        />
        <Composition
          id="ForIn2-UserKey3D"
          component={UserKey3D}
          durationInFrames={USER_KEY_3D_FRAMES}
          fps={30}
          width={1920}
          height={1080}
        />
      </Folder>
      <Folder name="for-in">
        <Composition
          id="ForIn1-Loop"
          component={Clip1Loop}
          durationInFrames={810}
          fps={30}
          width={1920}
          height={1080}
        />
        <Still
          id="ForIn1-Card"
          component={ForInCard1}
          width={1920}
          height={1080}
          defaultProps={{ animate: false }}
        />
        <Composition
          id="ForIn2-Order"
          component={Clip2Order}
          durationInFrames={750}
          fps={30}
          width={1920}
          height={1080}
        />
        <Still
          id="ForIn2-Card"
          component={ForInCard2}
          width={1920}
          height={1080}
          defaultProps={{ animate: false }}
        />
        <Composition
          id="ForIn3-IntegerKeys"
          component={Clip3Integer}
          durationInFrames={890}
          fps={30}
          width={1920}
          height={1080}
        />
        <Still
          id="ForIn3-Card"
          component={ForInCard3}
          width={1920}
          height={1080}
          defaultProps={{ animate: false }}
        />
      </Folder>
    </>
  );
};
