declare module "fullpage.js" {
  export interface FullPageSection {
    anchor?: string;
    index: number;
    item: HTMLElement;
    isFirst: boolean;
    isLast: boolean;
  }

  export interface FullPageOptions {
    licenseKey?: string;
    anchors?: string[];
    navigation?: boolean;
    navigationPosition?: "left" | "right";
    navigationTooltips?: string[];
    showActiveTooltip?: boolean;
    scrollingSpeed?: number;
    easingcss3?: string;
    keyboardScrolling?: boolean;
    animateAnchor?: boolean;
    recordHistory?: boolean;
    scrollOverflow?: boolean;
    credits?: {
      enabled?: boolean;
      label?: string;
      position?: "left" | "right";
    };
    onLeave?: (
      origin: FullPageSection,
      destination: FullPageSection,
      direction: string,
      trigger: string,
    ) => boolean | void;
    afterLoad?: (
      origin: FullPageSection,
      destination: FullPageSection,
      direction: string,
      trigger: string,
    ) => void;
  }

  export interface FullPageInstance {
    destroy: (type?: string) => void;
    moveTo: (section: string | number, slide?: number) => void;
    moveSectionDown: () => void;
    moveSectionUp: () => void;
  }

  const fullpage: new (
    selector: string | HTMLElement,
    options?: FullPageOptions,
  ) => FullPageInstance;

  export default fullpage;
}
