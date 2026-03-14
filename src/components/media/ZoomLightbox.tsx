import type { CSSProperties } from 'react';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import 'yet-another-react-lightbox/styles.css';

interface ZoomLightboxSlide {
  src: string;
  alt?: string;
  width?: number;
  height?: number;
}

interface ZoomSettings {
  maxZoomPixelRatio?: number;
  scrollToZoom?: boolean;
}

interface ControllerSettings {
  closeOnBackdropClick?: boolean;
}

interface CarouselSettings {
  finite?: boolean;
}

interface ZoomLightboxProps {
  open: boolean;
  close: () => void;
  slides: ZoomLightboxSlide[];
  index?: number;
  zoom?: ZoomSettings;
  controller?: ControllerSettings;
  carousel?: CarouselSettings;
  styles?: {
    container?: CSSProperties;
  };
}

export default function ZoomLightbox({
  open,
  close,
  slides,
  index,
  zoom,
  controller,
  carousel,
  styles,
}: ZoomLightboxProps) {
  return (
    <Lightbox
      open={open}
      close={close}
      slides={slides}
      index={index}
      plugins={[Zoom]}
      zoom={zoom}
      controller={controller}
      carousel={carousel}
      styles={styles}
    />
  );
}
