import 'yet-another-react-lightbox/styles.css';
import 'yet-another-react-lightbox/plugins/captions.css';
import Lightbox from 'yet-another-react-lightbox';
import Zoom from 'yet-another-react-lightbox/plugins/zoom';
import Captions from 'yet-another-react-lightbox/plugins/captions';

interface HomeLightboxSlide {
  src: string;
  alt?: string;
  title?: string;
  description?: string;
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
      plugins={[Zoom, Captions]}
      zoom={{
        maxZoomPixelRatio: 4,
        scrollToZoom: true,
      }}
      captions={{
        showToggle: true,
        descriptionTextOnly: false,
      }}
      carousel={{ finite: false }}
      controller={{ closeOnBackdropClick: true }}
      styles={{
        container: { backgroundColor: 'rgba(0, 0, 0, 0.9)' },
      }}
    />
  );
}
