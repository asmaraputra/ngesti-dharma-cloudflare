import 'yet-another-react-lightbox/styles.css';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';

interface HomeLightboxSlide {
  src: string;
  alt?: string;
}

interface HomeLightboxProps {
  open: boolean;
  index: number;
  slides: HomeLightboxSlide[];
  onClose: () => void;
}

export default function HomeLightbox({ open, index, slides, onClose }: HomeLightboxProps) {
  return (
    <Lightbox
      open={open}
      index={index}
      close={onClose}
      slides={slides}
      plugins={[Zoom]}
      zoom={{
        maxZoomPixelRatio: 4,
        scrollToZoom: true,
      }}
      carousel={{ finite: false }}
      controller={{ closeOnBackdropClick: true }}
      styles={{
        container: { backgroundColor: 'rgba(0, 0, 0, 0.9)' },
      }}
    />
  );
}
