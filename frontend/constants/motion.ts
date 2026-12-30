import {
  Easing,
  FadeInDown,
  ReduceMotion,
  type BaseAnimationBuilder,
} from "react-native-reanimated";
import { Motion } from "./theme";

export const RevealEasing = Easing.bezier(...Motion.easing);

/** Short fade-and-rise entrance, staggered by `index`. */
export function reveal(index: number = 0): BaseAnimationBuilder {
  return FadeInDown.duration(Motion.reveal)
    .delay(index * Motion.stagger)
    .easing(RevealEasing)
    .withInitialValues({ opacity: 0, transform: [{ translateY: 16 }] })
    .reduceMotion(ReduceMotion.System);
}
