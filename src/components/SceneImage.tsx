import { phoneArt, useUprightPhone, type ArtName } from "@/lib/phoneArt";

interface SceneImageProps {
  name: ArtName;
  /** 3072px and 1920px wide. */
  src: string;
  srcMd: string;
  sizes: string;
  /** Horizontal focus on a phone in %; the phone picture was cut around it. */
  phoneX: number;
  onLoaded?: () => void;
  priority?: boolean;
}

/** The painted backdrop itself. Upright phones load only the half they can show, just as sharp. */
const SceneImage = ({ name, src, srcMd, sizes, phoneX, onLoaded, priority }: SceneImageProps) => {
  const phone = useUprightPhone();
  const common = { alt: "", decoding: "async", onLoad: onLoaded, onError: onLoaded, fetchPriority: priority ? "high" : undefined } as const;
  if (!phone) return <img key="wide" src={src} srcSet={`${srcMd} 1920w, ${src} 3072w`} sizes={sizes} {...common} />;
  const art = phoneArt(name);
  return <img key="phone" src={art.small} srcSet={`${art.small} 1200w, ${art.full} 1536w`} sizes="max(79vh, 506px)" style={{ left: `${phoneX / 2}%`, right: "auto", width: "50%" }} {...common} />;
};

export default SceneImage;
