import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import SceneGlow from "@/components/SceneGlow";
import Scene from "@/components/Scene";
import LiveSprite from "@/components/LiveSprite";
import train from "@/assets/art/lost-train.webp";
import trainLight from "@/assets/art/lost-train-light.webp";
import crack from "@/assets/art/lost-crack.webp";
import chain from "@/assets/art/lost-chain.webp";
import bg from "@/assets/art/bg-lost.webp";
import bgMd from "@/assets/art/bg-lost-md.webp";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <main className="relative flex min-h-screen items-center overflow-hidden bg-background px-5">
      <Scene name="lost" src={bg} srcMd={bgMd} phoneFocus="72% 40%">
        <SceneGlow scene="lost" pic={bgMd} />
        {/* The crack in the moon breathes, and light runs down it. */}
        <div className="moon-crack" style={{ "--crack": `url(${crack})` } as React.CSSProperties}><i /><i /></div>
        {/* The carriage rattles along the broken track; its windows flicker. */}
        <div className="lost-train"><div>
          <img src={train} alt="" />
          <img src={trainLight} alt="" className="lost-train-light" />
        </div></div>
        <LiveSprite name="raven" ms={72} x={104} y={27} w={14} move="cross" trip={15} delay={2} />
        <LiveSprite name="raven" ms={60} x={106} y={53} w={6} move="cross" trip={19} delay={12} />
        {/* Hangs from the top of the page on a real chain and swings like a pendulum. */}
        <div className="lost-lantern">
          <div className="lost-chain" style={{ backgroundImage: `url(${chain})` }} />
          <LiveSprite name="lantern" ms={110} />
        </div>
      </Scene>
      <div className="relative z-10 mx-auto w-full max-w-6xl">
        <h1 className="page-title">The track<br /><b>ends here</b></h1>
        <p className="page-lede">404. There is no page at this address.</p>
        <div className="mt-7 flex flex-wrap items-center gap-6">
          <Link to="/" className="cta">Take me home</Link>
          <Link to="/apps" className="about-link">See my apps</Link>
        </div>
      </div>
    </main>
  );
};

export default NotFound;
