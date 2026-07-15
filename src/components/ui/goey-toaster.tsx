import type { ComponentProps } from "react";
import { GooeyToaster, gooeyToast } from "goey-toast";

type ToasterProps = ComponentProps<typeof GooeyToaster>;

/** App toast host. Defaults: light, bottom-right, smooth morph. */
const Toaster = (props: ToasterProps) => (
  <GooeyToaster
    theme="light"
    position="bottom-right"
    preset="smooth"
    {...props}
  />
);

// Alias so call sites keep toast.success / toast.error without churn.
const toast = gooeyToast;

export { Toaster, toast, gooeyToast, GooeyToaster };
