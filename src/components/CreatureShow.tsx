import { useEffect, useState } from "react";

/** One creature at a time, so the web behind it stays readable. */
const CreatureShow = ({ images, className }: { images: string[]; className: string }) => {
  const [i, setI] = useState(0);

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const timer = window.setInterval(() => setI(n => (n + 1) % images.length), 4200);
    return () => window.clearInterval(timer);
  }, [images.length]);

  return <div className={className} aria-hidden="true"><img key={i} src={images[i]} alt="" className="pd-one" /></div>;
};

export default CreatureShow;
